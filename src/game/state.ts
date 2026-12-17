/**
 * Persistent player state: party, inventory, dex, quests, skills, flags.
 * Pure logic — no DOM. Persistence lives in save.ts.
 */
import type {
  CharacterDef, DialogueEffect, ItemDef, QuestDef, SkillDef, SkillId, SpeciesDef,
} from '../content/schema.ts';
import type { ContentDB } from './content.ts';
import {
  mulberry32, newCreature, statsAtLevel, type CreatureInstance,
} from './engine.ts';

export const SAVE_VERSION = 1;

export interface DexEntry { seen: boolean; caught: boolean }
export interface QuestState {
  active: boolean;
  done: boolean;
  /** objective index → progress count */
  progress: number[];
}

export interface GameState {
  version: number;
  name: string;
  /** overworld position */
  mode: 'world' | 'town';
  town?: string;
  wx: number;
  wy: number;
  tx: number;
  ty: number;
  facing: 'up' | 'down' | 'left' | 'right';
  party: CreatureInstance[];
  box: CreatureInstance[];
  inventory: Record<string, number>;
  coins: number;
  dex: Record<string, DexEntry>;
  quests: Record<string, QuestState>;
  flags: Record<string, number>;
  standing: Record<string, number>;
  skills: Record<string, number>; // SkillId → xp
  visited: string[];
  battles: Record<string, boolean>; // battleId → won
  endings: string[];
  event?: string; // active world event id
  steps: number;
  caughtTotal: number;
  startedAt: number;
}

export function newGame(db: ContentDB): GameState {
  const start = db.world.towns.find((t) => t.id === db.world.startTown) ?? db.world.towns[0];
  // roll a world event for this journey
  let eventId: string | undefined;
  {
    const total = db.events.reduce((s, e) => s + e.weight, 0);
    let r = mulberry32(Date.now() >>> 0)() * total;
    for (const e of db.events) {
      r -= e.weight;
      if (r <= 0) { eventId = e.id; break; }
    }
  }
  return {
    version: SAVE_VERSION,
    name: 'Weaver',
    mode: 'world',
    wx: start.x,
    wy: start.y,
    tx: 0,
    ty: 0,
    facing: 'down',
    party: [],
    box: [],
    inventory: {
      it_sigil_crude: 5,
      it_pot_mending_tonic: 3,
      it_pot_bait: 2,
    },
    coins: 300,
    dex: {},
    quests: {},
    flags: {},
    standing: {},
    skills: {},
    visited: [start.id],
    battles: {},
    endings: [],
    event: eventId,
    steps: 0,
    caughtTotal: 0,
    startedAt: Date.now(),
  };
}

/* ------------------------------------------------------------- party */

export function addCreature(db: ContentDB, s: GameState, inst: CreatureInstance): string {
  void db;
  if (s.party.length < 6) {
    s.party.push(inst);
    return 'party';
  }
  s.box.push(inst);
  return 'box';
}

export function healPartyWith(db: ContentDB, s: GameState): void {
  for (const p of [...s.party, ...s.box]) {
    p.status = null;
    p.statusData = 0;
    const sp = db.speciesById.get(p.speciesId);
    if (sp) p.hp = statsAtLevel(sp, p.level).hp;
    for (const m of p.moves) {
      const def = db.movesById.get(m.id);
      m.pp = def?.pp ?? m.pp;
    }
  }
}

/* --------------------------------------------------------- inventory */

export function addItem(s: GameState, item: string, qty: number): void {
  s.inventory[item] = Math.max(0, (s.inventory[item] ?? 0) + qty);
  if (s.inventory[item] === 0) delete s.inventory[item];
}
export function countItem(s: GameState, item: string): number {
  return s.inventory[item] ?? 0;
}
export function removeItem(s: GameState, item: string, qty: number): boolean {
  if (countItem(s, item) < qty) return false;
  s.inventory[item] -= qty;
  if (s.inventory[item] <= 0) delete s.inventory[item];
  return true;
}

/* ---------------------------------------------------------------- dex */

export function seeSpecies(s: GameState, id: string): void {
  const e = s.dex[id];
  if (e) { e.seen = true; return; }
  s.dex[id] = { seen: true, caught: false };
}
export function catchSpecies(s: GameState, id: string): void {
  const e = s.dex[id];
  if (e) { e.seen = true; e.caught = true; return; }
  s.dex[id] = { seen: true, caught: true };
  s.caughtTotal++;
}

/* -------------------------------------------------------------- quest */

export function questAvailable(db: ContentDB, s: GameState, q: QuestDef): boolean {
  void db;
  const st = s.quests[q.id];
  if (st?.active || st?.done) return false;
  return q.prerequisites.every((p) => s.quests[p]?.done);
}

export function startQuest(s: GameState, q: QuestDef): void {
  s.quests[q.id] = { active: true, done: false, progress: q.objectives.map(() => 0) };
}

export interface QuestEvent {
  kind: 'catch' | 'defeat' | 'gather' | 'deliver' | 'talk' | 'reach' | 'craft' | 'boss';
  species?: string;
  type?: string;
  item?: string;
  target?: string;
  biome?: string;
}

/** Push a world event into active quests. Returns toasts. */
export function notifyQuests(db: ContentDB, s: GameState, ev: QuestEvent): string[] {
  const toasts: string[] = [];
  for (const q of db.quests) {
    const st = s.quests[q.id];
    if (!st?.active || st.done) continue;
    let changed = false;
    q.objectives.forEach((o, i) => {
      if (st.progress[i] >= o.count) return;
      if (!objectiveMatches(o, ev, s)) return;
      st.progress[i]++;
      changed = true;
      toasts.push(`◈ ${q.title}: ${o.label} (${st.progress[i]}/${o.count})`);
    });
    if (changed && q.objectives.every((o, i) => (st.progress[i] ?? 0) >= o.count)) {
      toasts.push(`✔ Quest complete: ${q.title} — report in or it will settle itself.`);
      completeQuest(db, s, q, toasts);
    }
  }
  return toasts;
}

function objectiveMatches(
  o: QuestDef['objectives'][number], ev: QuestEvent, s: GameState,
): boolean {
  switch (o.kind) {
    case 'catch':
      if (ev.kind !== 'catch') return false;
      if (o.species && ev.species !== o.species) return false;
      if (o.type && ev.type !== o.type) return false;
      if (o.biome && ev.biome !== o.biome) return false;
      return true;
    case 'defeat':
      if (ev.kind !== 'defeat') return false;
      if (o.species && ev.species !== o.species) return false;
      if (o.type && ev.type !== o.type) return false;
      if (o.biome && ev.biome !== o.biome) return false;
      return true;
    case 'gather':
      return ev.kind === 'gather' && !!o.item && ev.item === o.item;
    case 'deliver':
      // delivering = possessing the item and talking to the target
      if (ev.kind !== 'talk') return false;
      if (o.target && ev.target !== o.target) return false;
      if (o.item && (s.inventory[o.item] ?? 0) < 1) return false;
      return true;
    case 'talk':
      return ev.kind === 'talk' && !!o.target && ev.target === o.target;
    case 'reach':
      if (ev.kind !== 'reach') return false;
      if (o.biome && ev.biome !== o.biome) return false;
      if (o.target && ev.target !== o.target) return false;
      return true;
    case 'craft':
      return ev.kind === 'craft' && !!o.item && ev.item === o.item;
    case 'boss':
      return ev.kind === 'boss' && !!o.target && ev.target === o.target;
    default:
      return false;
  }
}

/** Grant rewards + flip state. Also activates `q.next` when set. */
export function completeQuest(db: ContentDB, s: GameState, q: QuestDef, toasts: string[]): void {
  const st = s.quests[q.id];
  if (!st || st.done) return;
  st.done = true;
  st.active = false;
  s.coins += q.rewards.coins;
  for (const it of q.rewards.items) addItem(s, it.item, it.qty);
  for (const sk of q.rewards.skillXp ?? []) {
    s.skills[sk.skill] = (s.skills[sk.skill] ?? 0) + sk.amount;
  }
  for (const stF of q.rewards.standing ? [q.rewards.standing] : []) {
    s.standing[stF.faction] = (s.standing[stF.faction] ?? 0) + stF.amount;
  }
  // exp to lead party member
  if (q.rewards.exp > 0 && s.party.length > 0) {
    s.party[0].exp += q.rewards.exp;
  }
  toasts.push(`★ ${q.title} turned in! +${q.rewards.coins} motes`);
  if (q.next) {
    const nx = db.quests.find((x) => x.id === q.next);
    if (nx && questAvailable(db, s, nx)) {
      startQuest(s, nx);
      toasts.push(`New quest: ${nx.title}`);
    }
  }
}

/* -------------------------------------------------------------- skills */

export function skillLevel(def: SkillDef, xp: number): number {
  let lv = 1;
  for (const t of def.levelThresholds) {
    if (xp >= t) lv++;
  }
  return Math.min(lv, def.levelThresholds.length + 1);
}

export function skillXp(db: ContentDB, s: GameState, skill: SkillId, amount: number): string {
  s.skills[skill] = (s.skills[skill] ?? 0) + amount;
  const def = db.skills.find((x) => x.id === skill);
  if (!def) return '';
  const before = skillLevel(def, s.skills[skill] - amount);
  const after = skillLevel(def, s.skills[skill]);
  if (after > before) return `${def.name} reached level ${after}!`;
  return '';
}

/* ------------------------------------------------------------- effects */

export interface EffectOutcome {
  toast?: string;
  battle?: string;
  openShop?: string;
  openStorage?: boolean;
  openCraft?: boolean;
  ending?: string;
  heal?: boolean;
  /** giveCreature produced this instance (main adds it) */
  creature?: CreatureInstance;
}

export function applyEffect(
  db: ContentDB, s: GameState, fx: DialogueEffect | undefined, rngSeed: number,
): EffectOutcome {
  if (!fx || fx.type === 'none') return {};
  switch (fx.type) {
    case 'startQuest': {
      const q = db.quests.find((x) => x.id === fx.quest);
      if (q && !s.quests[q.id]?.active && !s.quests[q.id]?.done) {
        startQuest(s, q);
        return { toast: `New quest: ${q.title}` };
      }
      return {};
    }
    case 'turnInQuest': {
      const q = db.quests.find((x) => x.id === fx.quest);
      if (q && s.quests[q.id]?.active && !s.quests[q.id]?.done) {
        const toasts: string[] = [];
        completeQuest(db, s, q, toasts);
        return { toast: toasts.join(' · ') };
      }
      return {};
    }
    case 'openShop':
      return { openShop: fx.shop };
    case 'healParty':
      healPartyWith(db, s);
      return { toast: 'Your party is fully rested.', heal: true };
    case 'openStorage':
      return { openStorage: true };
    case 'openCraft':
      return { openCraft: true };
    case 'giveItem':
      addItem(s, fx.item, fx.qty);
      return { toast: `Received ${db.itemsById.get(fx.item)?.name ?? fx.item} ×${fx.qty}` };
    case 'takeItem':
      removeItem(s, fx.item, fx.qty);
      return {};
    case 'giveCreature': {
      const sp = db.speciesById.get(fx.creature);
      if (!sp) return {};
      const inst = newCreature(sp, 5, mulberry32(rngSeed));
      return { creature: inst, toast: `${sp.name} joined you!` };
    }
    case 'setFlag':
      s.flags[fx.flag] = 1;
      return {};
    case 'battle':
      return { battle: fx.battle };
    case 'teachMove':
      return { toast: `Learned ${db.movesById.get(fx.move)?.name ?? fx.move}!` };
    case 'standing':
      s.standing[fx.faction] = (s.standing[fx.faction] ?? 0) + fx.delta;
      return { toast: `Standing with ${fx.faction} ${fx.delta > 0 ? '+' : ''}${fx.delta}` };
    case 'ending':
      if (!s.endings.includes(fx.endingId)) s.endings.push(fx.endingId);
      return { ending: fx.endingId };
    default:
      return {};
  }
}

/* ------------------------------------------------------ dialogue graph */

export function dialogueIdFor(ch: CharacterDef): string | null {
  if (ch.storyTag) {
    const map: Record<string, string> = {
      main: 'dl_main_start',
      trainer: 'dl_captain_trial',
      keeper: 'dl_keeper_seals',
      seal1: 'dl_warden_verdant',
      seal2: 'dl_warden_iron',
      seal3: 'dl_warden_aether',
      villain: 'dl_final',
    };
    if (map[ch.storyTag]) return map[ch.storyTag];
    if (ch.storyTag === 'rival') return 'dl_rival_1';
    if (ch.storyTag === 'merchant') return null;
  }
  const talk = `dl_talk_${ch.id.slice(3)}`;
  return talk;
}

/** Rival ladder advances with story flags. */
export function rivalGraphFor(s: GameState, base: string): string {
  void base;
  const seals = ['seal_verdant', 'seal_iron', 'seal_aether'].filter((f) => s.flags[f]).length;
  if (seals === 0) return 'dl_rival_1';
  if (seals < 3) return 'dl_rival_2';
  return 'dl_rival_3';
}

/** Story gating: seals open after their prerequisite quests, keeper after seals. */
export function storyGraphAvailable(db: ContentDB, s: GameState, graphId: string): boolean {
  void db;
  const flagOnce: Record<string, string> = {
    dl_main_start: 'met_reeve',
    dl_captain_trial: 'captain_trial_done',
    dl_warden_verdant: 'seal_verdant',
    dl_warden_iron: 'seal_iron',
    dl_warden_aether: 'seal_aether',
  };
  const once = flagOnce[graphId];
  if (once && s.flags[once]) {
    // these graphs replay only when their quest is still active
    const questFor: Record<string, string> = {
      dl_captain_trial: 'q_main_first_thread',
      dl_warden_verdant: 'q_main_seal_verdant',
      dl_warden_iron: 'q_main_seal_iron',
      dl_warden_aether: 'q_main_seal_aether',
    };
    const qid = questFor[graphId];
    if (!qid) return false;
    return !!s.quests[qid]?.active && !s.quests[qid]?.done;
  }
  return true;
}

export type { ItemDef, SpeciesDef };
