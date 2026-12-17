/**
 * MYTHWEAVE: THE LIVING BESTIARY — game bootstrap & orchestrator.
 *
 * Wires content loading, overworld/town simulation, encounters, scripted
 * battles, dialogue effects, quests, stations, panels, save/load and the
 * ending milestone into a single state machine.
 *
 * The original 3D prototype entry lives in src/main-prototype.ts.
 */
import '@fontsource/press-start-2p';
import '@fontsource/silkscreen/400.css';
import '@fontsource/silkscreen/700.css';
import './styles.css';

import type { CharacterDef, DialogueEffect, LootTable, PoiDef, TownDef } from './content/schema.ts';
import { loadContent, type ContentDB } from './game/content.ts';
import { hasSave, loadSave, writeSave } from './game/save.ts';
import {
  addItem, addCreature, applyEffect, catchSpecies, dialogueIdFor, healPartyWith,
  newGame, notifyQuests, rivalGraphFor, seeSpecies, storyGraphAvailable,
  type GameState, type QuestEvent, type EffectOutcome,
} from './game/state.ts';
import {
  mulberry32, newCreature, type CreatureInstance,
} from './game/engine.ts';
import { WorldView, type NpcDraw } from './render/worldView.ts';
import { openTitle } from './ui/title.ts';
import { DialogueUI } from './ui/dialogue.ts';
import { BattleUI, type BattleOpts } from './ui/battle.ts';
import { openCraft, openMenu, openQuestBoard, openShop, openStorage, type MenuDeps } from './ui/menu.ts';
import { clear, el } from './ui/dom.ts';

type Mode = 'boot' | 'title' | 'world' | 'dialogue' | 'battle' | 'panel' | 'ending';

interface PendingScripted {
  battleId: string;
  fromChar?: CharacterDef;
}

class Game {
  private db!: ContentDB;
  private state!: GameState;
  private view!: WorldView;
  private mode: Mode = 'boot';
  private readonly keys = new Set<string>();
  private justPressed = new Set<string>();
  private readonly overlay!: HTMLElement;
  private readonly hud!: HTMLElement;
  private readonly toastHost!: HTMLElement;
  private readonly dialogue = new DialogueUI();
  private readonly battleUI: BattleUI;
  private npcCache = new Map<string, NpcDraw[]>();
  private lastTile = '';
  private lastTime = 0;
  private pendingBattle: PendingScripted | null = null;
  private pendingPanel: (() => void) | null = null;
  private pendingEnding: string | null = null;
  private lastAutoSave = 0;
  private hint: string | null = null;

  constructor() {
    const app = document.getElementById('app');
    if (!app) throw new Error('#app missing');
    app.innerHTML = '';
    const canvas = el('<canvas id="world"></canvas>');
    const hud = el(`
      <div id="hud">
        <div class="hud-group"><span id="hud-place">…</span></div>
        <div class="hud-group"><span class="motes" id="hud-motes">0 ◈</span></div>
        <div class="hud-group"><span class="event-chip" id="hud-event"></span></div>
        <div class="spacer"></div>
        <button class="hud-btn" id="btn-menu">☰ Menu (Tab)</button>
        <button class="hud-btn" id="btn-camp" hidden>♨ Camp</button>
        <button class="hud-btn" id="btn-save">▣ Save</button>
      </div>
    `);
    const toasts = el('<div id="toasts"></div>');
    const overlay = el('<div id="overlay"></div>');
    app.append(canvas, hud, toasts, overlay);
    this.overlay = overlay;
    this.hud = hud;
    this.toastHost = toasts;

    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.justPressed.add(e.code);
      this.keys.add(e.code);
      if (['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    hud.querySelector('#btn-menu')?.addEventListener('click', () => this.openMenuPanel());
    hud.querySelector('#btn-camp')?.addEventListener('click', () => this.openPanel(() =>
      openCraft(this.overlay, this.menuDeps(), null)));
    hud.querySelector('#btn-save')?.addEventListener('click', () => this.save(true));

    this.battleUI = new BattleUI(() => this.db, () => this.state);
  }

  /* ------------------------------------------------------------- boot */

  async boot(): Promise<void> {
    this.mode = 'boot';
    openTitle(this.overlay, {
      hasSave: hasSave(),
      loading: true,
      onNew: () => undefined,
      onContinue: () => undefined,
    });
    try {
      this.db = await loadContent();
      const seed = this.db.world.seed;
      this.view = new WorldView(
        document.getElementById('world') as HTMLCanvasElement,
        this.db,
        { seed, size: this.db.world.size },
      );
      openTitle(this.overlay, {
        hasSave: hasSave(),
        loading: false,
        onNew: () => this.newGame(),
        onContinue: () => this.continueGame(),
      });
    } catch (err) {
      // transient CDN failures are retried inside the loader; if we still
      // fail, the title offers a working retry instead of a dead end.
      openTitle(this.overlay, {
        hasSave: hasSave(),
        loading: false,
        error: `Failed to load bestiary data: ${err instanceof Error ? err.message : String(err)} — press a button to retry`,
        onNew: () => void this.boot(),
        onContinue: () => void this.boot(),
      });
    }
    requestAnimationFrame((t) => this.frame(t));
  }

  private newGame(): void {
    this.state = newGame(this.db);
    this.npcCache.clear();
    clear(this.overlay);
    this.mode = 'world';
    this.updateHud();
    const ev = this.db.events.find((e) => e.id === this.state.event);
    if (ev) this.toast(`World event: ${ev.name} — ${ev.description}`);
    this.save(false);
    // keeper offers the first thread
    this.openDialogue('dl_starter', { requireEmptyParty: true });
  }

  private continueGame(): void {
    const saved = loadSave();
    if (!saved) {
      this.toast('No compatible save found.');
      return;
    }
    this.state = saved;
    this.npcCache.clear();
    clear(this.overlay);
    this.mode = 'world';
    this.updateHud();
    this.toast('Welcome back, Weaver.');
  }

  /* --------------------------------------------------------- services */

  private menuDeps(): MenuDeps {
    return {
      db: this.db,
      game: this.state,
      toast: (m) => this.toast(m),
      save: () => this.save(false),
      notify: (ev) => this.notify(ev),
      onClosed: () => {
        this.mode = 'world';
        this.updateHud();
      },
    };
  }

  private toast(msg: string): void {
    if (!msg) return;
    const t = el(`<div class="toast">${msg}</div>`);
    this.toastHost.appendChild(t);
    window.setTimeout(() => t.classList.add('fade'), 3400);
    window.setTimeout(() => t.remove(), 4000);
    while (this.toastHost.children.length > 4) this.toastHost.firstElementChild?.remove();
  }

  private save(manual: boolean): void {
    if (!this.state) return;
    if (writeSave(this.state) && manual) this.toast('Game saved.');
  }

  private notify(ev: QuestEvent): string[] {
    const toasts = notifyQuests(this.db, this.state, ev);
    if (toasts.length > 0) this.save(false);
    return toasts;
  }

  private heal(): void {
    healPartyWith(this.db, this.state);
  }

  /* --------------------------------------------------------- dialogue */

  private openDialogue(graphId: string, opts: { requireEmptyParty?: boolean } = {}): void {
    if (this.mode !== 'world' && this.mode !== 'dialogue') return;
    const graph = this.db.dialogue.find((g) => g.id === graphId);
    if (!graph) {
      this.toast('…');
      return;
    }
    this.mode = 'dialogue';
    if (graphId === 'dl_main_start') this.state.flags.met_reeve = 1;
    this.dialogue.open(this.overlay, this.db, graphId, {
      onEffect: (fx) => this.onDialogueEffect(fx),
      onClose: () => {
        this.mode = 'world';
        this.updateHud();
        // starter must pick someone
        if (opts.requireEmptyParty && this.state.party.length === 0) {
          this.toast('The Keeper waits for your choice.');
          window.setTimeout(() => this.openDialogue('dl_starter', { requireEmptyParty: true }), 350);
          return;
        }
        this.flushPending();
      },
    }, (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0);
  }

  private onDialogueEffect(fx: DialogueEffect | undefined): void {
    const out: EffectOutcome = applyEffect(this.db, this.state, fx, Date.now() >>> 0);
    if (out.creature) {
      const where = addCreature(this.db, this.state, out.creature);
      catchSpecies(this.state, out.creature.speciesId);
      this.toast(`${out.creature.speciesId ? this.db.speciesById.get(out.creature.speciesId)?.name : ''} joined — sent to ${where}.`);
    }
    if (out.toast) this.toast(out.toast);
    if (out.heal) this.save(false);
    if (out.battle) this.pendingBattle = { battleId: out.battle };
    if (out.ending) this.pendingEnding = out.ending;
    if (out.openShop) {
      const shopId = out.openShop;
      this.pendingPanel = () => openShop(this.overlay, this.menuDeps(), shopId);
    }
    if (out.openStorage) this.pendingPanel = () => openStorage(this.overlay, this.menuDeps());
    if (out.openCraft) this.pendingPanel = () => openCraft(this.overlay, this.menuDeps(), 'workbench');
    if (fx?.type === 'ending') {
      // gate the finale: only when the reweave quest has actually turned in
      const ready = this.state.quests.q_main_reweave?.done === true;
      if (!ready) {
        this.pendingEnding = null;
        this.toast('The Loom hums — but the final thread is not yours to cast yet.');
      }
    }
    for (const t of this.notifyAll(fx)) this.toast(t);
  }

  private notifyAll(fx: DialogueEffect | undefined): string[] {
    if (!fx) return [];
    const out: string[] = [];
    if (fx.type === 'startQuest' || fx.type === 'turnInQuest' || fx.type === 'giveItem') {
      // quest deltas handled inside applyEffect; talk objectives notified by caller
    }
    return out;
  }

  private flushPending(): void {
    const battle = this.pendingBattle;
    const panel = this.pendingPanel;
    const ending = this.pendingEnding;
    this.pendingBattle = null;
    this.pendingPanel = null;
    this.pendingEnding = null;
    if (battle) {
      window.setTimeout(() => this.startScriptedBattle(battle.battleId, battle.fromChar), 250);
      return;
    }
    if (panel) {
      this.mode = 'panel';
      window.setTimeout(() => panel(), 150);
      return;
    }
    if (ending) {
      window.setTimeout(() => this.showEnding(ending), 300);
    }
  }

  /* ---------------------------------------------------------- talking */

  private talkTo(ch: CharacterDef): void {
    // quest progress first (talk / deliver objectives)
    const before = this.state.quests;
    void before;
    const toasts = this.notify({ kind: 'talk', target: ch.id });
    toasts.forEach((t) => this.toast(t));

    // choose a dialogue graph
    let graphId: string | null = dialogueIdFor(ch);
    if (ch.storyTag === 'rival') graphId = rivalGraphFor(this.state, graphId ?? '');
    if (graphId && !this.graphAllowed(graphId)) graphId = null;
    if (graphId === 'dl_starter') graphId = null; // only via new-game flow

    if (graphId && this.db.dialogue.some((g) => g.id === graphId)) {
      this.openDialogue(graphId);
      // trainer challenge after conversation
      if (ch.trainer) {
        const origClose = () => undefined;
        void origClose;
      }
      return;
    }

    // no graph — greeting fallback (all 1,085 characters still speak)
    this.mode = 'dialogue';
    const line = ch.greeting;
    this.dialogue.openCustom(this.overlay, this.db, line, ch.name, () => {
      this.mode = 'world';
      if (ch.trainer && !this.state.flags[`tw_${ch.id}`]) this.challengeFrom(ch);
      this.updateHud();
    });
    void this.db;
  }

  private graphAllowed(graphId: string): boolean {
    if (!storyGraphAvailable(this.db, this.state, graphId)) return false;
    if (graphId === 'dl_keeper_seals') {
      return !!this.state.quests.q_main_reweave?.active && !this.state.quests.q_main_reweave?.done;
    }
    if (graphId === 'dl_main_start') return !this.state.flags.met_reeve;
    return true;
  }

  private challengeFrom(ch: CharacterDef): void {
    if (!ch.trainer) return;
    const ok = window.confirm(`${ch.name} wants a battle. Accept?`);
    if (!ok) return;
    const seed = (Date.now() ^ hashName(ch.id)) >>> 0;
    const rng = mulberry32(seed);
    const foeTeam = ch.trainer.team.map((t) => {
      const sp = this.db.speciesById.get(t.species);
      if (!sp) throw new Error(`trainer species ${t.species}`);
      const inst = newCreature(sp, t.level, rng);
      if (t.moveIds?.length) {
        inst.moves = t.moveIds.slice(0, 4).map((id) => ({
          id, pp: this.db.movesById.get(id)?.pp ?? 5,
        }));
      }
      return inst;
    });
    seeSpeciesFoes(this.db, this.state, foeTeam);
    this.startBattle({
      kind: 'trainer',
      foeTeam,
      canCapture: false,
      canFlee: false,
      intro: `${ch.name} steps forward: “Show me your thread.”`,
    }, {
      rewardCoins: ch.trainer.reward,
      onWin: () => {
        this.state.flags[`tw_${ch.id}`] = 1;
        this.toast(`${ch.name}: “${ch.trainer?.winLine ?? 'Well fought.'}”`);
      },
      onLose: () => this.toast(`${ch.name}: “${ch.trainer?.loseLine ?? 'Train harder.'}”`),
    });
  }

  /* --------------------------------------------------------- battles */

  private startWildEncounter(biomeId: string): void {
    const table = this.db.encounters.find((e) => e.id === biomeId);
    if (!table || table.thicket.length === 0) return;
    const ev = this.db.events.find((e) => e.id === this.state.event);
    const rarityBoost = ev?.effects.encounterRarityBoost;
    const entries = table.thicket.map((en) => {
      let w = en.weight;
      if (rarityBoost) {
        const sp = this.db.speciesById.get(en.species);
        if (sp && sp.rarity === rarityBoost.rarity) w *= rarityBoost.mult;
      }
      return { en, w };
    });
    const total = entries.reduce((s, x) => s + x.w, 0);
    let r = mulberry32((Date.now() ^ (this.state.steps * 40503)) >>> 0)() * total;
    let pick = entries[0].en;
    for (const e of entries) {
      r -= e.w;
      if (r <= 0) { pick = e.en; break; }
    }
    const sp = this.db.speciesById.get(pick.species);
    if (!sp) return;
    const lvl = pick.minLevel + Math.floor(Math.random() * (pick.maxLevel - pick.minLevel + 1));
    const inst = newCreature(sp, lvl, mulberry32(Date.now() >>> 0));
    seeSpecies(this.state, sp.id);
    const biome = this.db.biomes.find((b) => b.id === biomeId);
    const weather = biome?.weather[Math.floor(Math.random() * biome.weather.length)] ?? 'none';
    this.startBattle({
      kind: 'wild',
      foeTeam: [inst],
      canCapture: true,
      canFlee: true,
      weather: weather as 'none' | 'rain' | 'sun' | 'hail' | 'sand',
      intro: `A wild ${sp.name} bursts from the weave! (Lv ${lvl})`,
    }, {
      onWin: () => {
        for (const t of this.notify({ kind: 'defeat', species: sp.id, type: sp.types[0], biome: biomeId })) {
          this.toast(t);
        }
      },
    });
  }

  private startScriptedBattle(battleId: string, fromChar?: CharacterDef): void {
    const def = this.db.battles.find((b) => b.id === battleId);
    if (!def) {
      this.toast(`Battle ${battleId} missing.`);
      return;
    }
    const maxLv = Math.max(1, ...this.state.party.map((p) => p.level));
    if (def.prereqLevel && maxLv < def.prereqLevel) {
      this.toast(`${def.name} refuses the unready: your strongest is Lv ${maxLv} (need ${def.prereqLevel}).`);
      return;
    }
    if (this.state.battles[def.id]) {
      this.toast('That trial is already won. (The echo lingers, but the thread is cut.)');
      return;
    }
    const rng = mulberry32((Date.now() ^ hashName(def.id)) >>> 0);
    const foeTeam = def.team.map((t) => {
      const sp = this.db.speciesById.get(t.species);
      if (!sp) throw new Error(`battle species ${t.species}`);
      const inst = newCreature(sp, t.level, rng);
      if (t.moveIds?.length) {
        inst.moves = t.moveIds.slice(0, 4).map((id) => ({
          id, pp: this.db.movesById.get(id)?.pp ?? 5,
        }));
      }
      return inst;
    });
    seeSpeciesFoes(this.db, this.state, foeTeam);
    const kind: BattleOpts['kind'] = def.kind === 'trainer' || def.kind === 'rival'
      ? 'trainer' : 'boss';
    this.startBattle(
      {
        kind,
        battleId: def.id,
        foeTeam,
        canCapture: false,
        canFlee: false,
        intro: def.intro,
      },
      {
        rewardCoins: def.reward.coins,
        rewardItems: def.reward.items,
        rewardSkillXp: def.reward.skillXp,
        rewardStanding: def.reward.standing,
        rewardExp: def.reward.exp,
        onWin: () => {
          this.state.battles[def.id] = true;
          this.toast(def.winLine);
          if (def.id === 'bt_story_captain') this.state.flags.captain_trial_done = 1;
          for (const t of this.notify({ kind: 'boss', target: def.id })) this.toast(t);
          // rare loot for rift/gate wins
          if (def.kind === 'rift' || def.kind === 'boss') {
            const suffix = def.id.replace(/^bt_(rift_|story_|final_)?/, '');
            const table =
              this.db.loot.find((l) => l.id === `lt_vault_${suffix}`) ??
              this.db.loot.find((l) => l.id === `lt_landmark_${suffix}`) ??
              this.db.loot.find((l) => l.id.includes(suffix));
            if (table) this.rollLoot(table, 'Spoils of the rift');
          }
        },
        onLose: () => this.toast(def.loseLine),
      },
      fromChar,
    );
  }

  private startBattle(
    opts: Omit<BattleOpts, 'onEnd'>,
    rewards: {
      rewardCoins?: number;
      rewardItems?: { item: string; qty: number }[];
      rewardSkillXp?: { skill: string; amount: number }[];
      rewardStanding?: { faction: string; amount: number };
      rewardExp?: number;
      onWin?(): void;
      onLose?(): void;
    },
    fromChar?: CharacterDef,
  ): void {
    if (this.state.party.filter((p) => (p.hp ?? 1) > 0).length === 0) {
      this.toast('Your party cannot battle — visit a healer.');
      return;
    }
    this.mode = 'battle';
    this.wipe();
    window.setTimeout(() => {
      this.battleUI.open(this.overlay, {
        ...opts,
        onEnd: (result, st) => {
          this.mode = 'world';
          this.updateHud();
          if (result === 'win') {
            rewards.onWin?.();
            this.grantRewards(rewards);
            this.save(false);
          } else if (result === 'lose') {
            rewards.onLose?.();
            this.toast('Your threads snapped — you wake at Loomreach...');
            this.heal();
            const start = this.db.world.towns.find((t) => t.id === this.db.world.startTown)!;
            this.state.mode = 'world';
            this.state.town = undefined;
            this.state.wx = start.x;
            this.state.wy = start.y;
            this.save(true);
          } else if (result === 'caught') {
            const foeInst = st.foe.team[st.foe.active]?.inst ?? st.foe.team[0].inst;
            const sp = this.db.speciesById.get(foeInst.speciesId);
            const where = addCreature(this.db, this.state, foeInst);
            catchSpecies(this.state, foeInst.speciesId);
            this.toast(`${sp?.name ?? 'It'} was bound to your weave — sent to ${where}!`);
            for (const t of this.notify({
              kind: 'catch', species: foeInst.speciesId, type: sp?.types[0], biome: this.currentBiome(),
            })) this.toast(t);
            this.save(true);
          } else {
            this.toast('It slipped the thread and fled.');
          }
          void fromChar;
        },
      });
    }, 320);
  }

  private grantRewards(r: {
    rewardCoins?: number; rewardItems?: { item: string; qty: number }[];
    rewardSkillXp?: { skill: string; amount: number }[];
    rewardStanding?: { faction: string; amount: number }; rewardExp?: number;
  }): void {
    const g = this.state;
    if (r.rewardCoins) {
      g.coins += r.rewardCoins;
      this.toast(`+${r.rewardCoins} ◈ motes`);
    }
    for (const it of r.rewardItems ?? []) {
      addItem(g, it.item, it.qty);
      this.toast(`+${this.db.itemsById.get(it.item)?.name ?? it.item} ×${it.qty}`);
    }
    for (const sk of r.rewardSkillXp ?? []) {
      g.skills[sk.skill] = (g.skills[sk.skill] ?? 0) + sk.amount;
    }
    if (r.rewardStanding) {
      const s = r.rewardStanding;
      g.standing[s.faction] = (g.standing[s.faction] ?? 0) + s.amount;
    }
    if (r.rewardExp && g.party[0]) {
      g.party[0].exp += Math.floor(r.rewardExp / 3);
    }
  }

  private wipe(): void {
    const w = el('<div class="wipe"></div>');
    this.overlay.appendChild(w);
    window.setTimeout(() => w.remove(), 650);
  }

  /* ------------------------------------------------------- overworld */

  private frame(t: number): void {
    const dt = Math.min(0.05, (t - this.lastTime) / 1000 || 0);
    this.lastTime = t;
    if (this.mode === 'world' && this.state && this.view) {
      this.handleWorldInput(dt, t / 1000);
      this.drawWorld(t / 1000);
      if (t - this.lastAutoSave > 60000) {
        this.lastAutoSave = t;
        this.save(false);
      }
    }
    this.justPressed = new Set();
    requestAnimationFrame((tt) => this.frame(tt));
  }

  private press(code: string): boolean {
    return this.justPressed.has(code);
  }

  private handleWorldInput(dt: number, time: number): void {
    void time;
    const s = this.state;
    const inTown = s.mode === 'town';
    if (this.press('Tab') || this.press('Escape')) {
      this.openMenuPanel();
      return;
    }

    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    const interact = this.press('KeyE') || this.press('Space') || this.press('Enter');

    const speed = 4.6;
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      const nx = (dx / len) * speed * dt;
      const ny = (dy / len) * speed * dt;
      if (Math.abs(dx) > Math.abs(dy)) s.facing = dx > 0 ? 'right' : 'left';
      else s.facing = dy > 0 ? 'down' : 'up';
      if (inTown) {
        if (this.canWalkTown(s.tx + nx, s.ty)) s.tx += nx;
        if (this.canWalkTown(s.tx, s.ty + ny)) s.ty += ny;
      } else {
        if (this.canWalkWorld(s.wx + nx, s.wy)) s.wx += nx;
        if (this.canWalkWorld(s.wx, s.wy + ny)) s.wy += ny;
      }
      const moved = Math.hypot(nx, ny);
      this.stepPhase += moved;
    }

    // tile transitions
    const px = inTown ? s.tx : s.wx;
    const py = inTown ? s.ty : s.wy;
    const key = `${Math.round(px)},${Math.round(py)}`;
    if (key !== this.lastTile) {
      this.lastTile = key;
      s.steps++;
      if (!inTown) this.onWorldStep();
    }

    this.hint = inTown ? this.townHint() : this.worldHint();
    if (interact) {
      if (inTown) this.townInteract();
      else this.worldInteract();
    }
    this.updateHudHint();
  }

  private stepPhase = 0;

  private canWalkWorld(x: number, y: number): boolean {
    const size = this.db.world.size;
    if (x < 3 || y < 3 || x > size - 3 || y > size - 3) return false;
    const tile = this.view.worldGen().tile(Math.round(x), Math.round(y));
    if (tile.water) return false;
    return true;
  }

  private canWalkTown(x: number, y: number): boolean {
    const town = this.currentTown();
    if (!town) return false;
    if (Math.hypot(x, y) > town.radius + 0.4) return false;
    for (const b of town.buildings) {
      if (x >= b.x - 0.2 && x <= b.x + b.w + 0.2 && y >= b.y - b.h - 0.2 && y <= b.y + 0.2) {
        return false;
      }
    }
    return true;
  }

  private onWorldStep(): void {
    const s = this.state;
    const tile = this.view.worldGen().tile(Math.round(s.wx), Math.round(s.wy));
    if (tile.thicket) {
      const biome = this.db.biomes.find((b) => b.id === tile.biome);
      const rate = biome?.encounterRate ?? 0.1;
      if (Math.random() < rate) {
        this.startWildEncounter(tile.biome);
      }
    }
  }

  /* ------------------------------------------------------------ hints */

  private nearestPoi(): PoiDef | null {
    const s = this.state;
    let best: PoiDef | null = null;
    let bestD = 99;
    for (const p of this.db.world.pois) {
      const d = Math.hypot(p.x - s.wx, p.y - s.wy);
      if (d < bestD) { bestD = d; best = p; }
    }
    return bestD <= 2.2 ? best : null;
  }

  private nearestTown(): TownDef | null {
    const s = this.state;
    let best: TownDef | null = null;
    let bestD = 99;
    for (const t of this.db.world.towns) {
      const d = Math.hypot(t.x - s.wx, t.y - s.wy);
      if (d < bestD) { bestD = d; best = t; }
    }
    return bestD <= 3 ? best : null;
  }

  private worldHint(): string | null {
    const s = this.state;
    const poi = this.nearestPoi();
    if (poi) return `E: ${poi.name} (${poi.kind})`;
    const town = this.nearestTown();
    if (town && Math.hypot(town.x - s.wx, town.y - s.wy) <= 3) return `E: Enter ${town.name}`;
    const node = this.view.nodeAt(s, Math.round(s.wx), Math.round(s.wy));
    if (node) return `E: Gather (${node.kind})`;
    return null;
  }

  private townHint(): string | null {
    const s = this.state;
    const town = this.currentTown();
    if (!town) return null;
    const npc = this.townNpcs(town).find((n) => Math.hypot(n.x - s.tx, n.y - s.ty) < 1.9);
    if (npc) return `E: Talk to ${npc.name}`;
    const st = town.stationSpots.find((sp) => Math.hypot(sp.x - s.tx, sp.y - s.ty) < 1.8);
    if (st) return `E: ${st.kind}`;
    const shopB = town.buildings.find((b) =>
      b.kind === 'shop' && s.tx >= b.x && s.tx <= b.x + b.w && s.ty >= b.y - b.h - 1.6 && s.ty <= b.y + 1.4);
    if (shopB) return 'E: Shop';
    if (Math.hypot(s.tx, s.ty) >= town.radius - 1.6) return 'E: Leave town';
    return null;
  }

  private updateHudHint(): void {
    const existing = this.hud.querySelector('#hud-hint');
    if (existing) existing.remove();
    if (this.hint) {
      const h = el(`<span id="hud-hint" style="color:var(--teal)">${this.hint}</span>`);
      this.hud.querySelector('.hud-group')?.appendChild(h);
    }
  }

  /* ---------------------------------------------------------- interact */

  private worldInteract(): void {
    const s = this.state;
    const poi = this.nearestPoi();
    if (poi) {
      this.interactPoi(poi);
      return;
    }
    const town = this.nearestTown();
    if (town) {
      s.mode = 'town';
      s.town = town.id;
      s.tx = 0;
      s.ty = 0;
      this.lastTile = '0,0';
      if (!s.visited.includes(town.id)) s.visited.push(town.id);
      this.toast(`Entered ${town.name}.`);
      for (const t of this.notify({ kind: 'reach', target: town.id, biome: town.biome })) this.toast(t);
      this.save(false);
      this.updateHud();
      return;
    }
    const node = this.view.nodeAt(s, Math.round(s.wx), Math.round(s.wy));
    if (node) this.gatherAt(Math.round(s.wx), Math.round(s.wy), node);
  }

  private interactPoi(poi: PoiDef): void {
    const s = this.state;
    if (poi.kind === 'shrine') {
      this.heal();
      this.toast(`${poi.name}: your threads settle. Party restored.`);
      this.save(true);
      for (const t of this.notify({ kind: 'reach', target: poi.id, biome: poi.biome })) this.toast(t);
      return;
    }
    if (poi.kind === 'landmark' || poi.kind === 'vault') {
      const flag = `poi_${poi.id}`;
      this.toast(`${poi.name} — ${poi.description}`);
      for (const t of this.notify({ kind: 'reach', target: poi.id, biome: poi.biome })) this.toast(t);
      if (!s.flags[flag]) {
        s.flags[flag] = 1;
        const suffix = poi.id.replace(/^[a-z]+_/, '');
        const table =
          this.db.loot.find((l) => l.id === `lt_landmark_${suffix}`) ??
          this.db.loot.find((l) => l.id === `lt_vault_${suffix}`) ??
          this.db.loot.find((l) => l.id.includes(suffix));
        if (table) this.rollLoot(table, poi.name);
        this.save(false);
      }
      return;
    }
    if (poi.battle) {
      this.startScriptedBattle(poi.battle);
    } else {
      this.toast(`${poi.name} — ${poi.description}`);
    }
  }

  private townInteract(): void {
    const s = this.state;
    const town = this.currentTown();
    if (!town) return;
    // NPC?
    const npcChar = this.townNpcChar(town);
    if (npcChar) {
      this.talkTo(npcChar);
      return;
    }
    // station?
    const st = town.stationSpots.find((sp) => Math.hypot(sp.x - s.tx, sp.y - s.ty) < 1.8);
    if (st) {
      switch (st.kind) {
        case 'heal':
          this.heal();
          this.toast('Your party is fully rested.');
          this.save(true);
          return;
        case 'storage':
          this.mode = 'panel';
          openStorage(this.overlay, this.menuDeps());
          return;
        case 'questBoard':
          this.mode = 'panel';
          openQuestBoard(this.overlay, this.menuDeps(), town.id);
          return;
        case 'travel':
          this.openTravel(town);
          return;
        case 'workbench':
        case 'kitchen':
        case 'forge':
        case 'alchemyTable':
        case 'loom':
        case 'campfire':
          this.mode = 'panel';
          openCraft(this.overlay, this.menuDeps(), st.kind);
          return;
        default:
          return;
      }
    }
    // shop building
    const shopB = town.buildings.find((b) =>
      b.kind === 'shop' && s.tx >= b.x && s.tx <= b.x + b.w && s.ty >= b.y - b.h - 1.6 && s.ty <= b.y + 1.4);
    if (shopB) {
      const shops = this.db.shops.filter((sh) => sh.town === town.id);
      if (shops.length > 0) {
        this.mode = 'panel';
        if (shops.length === 1) openShop(this.overlay, this.menuDeps(), shops[0].id);
        else this.openShopChooser(shops.map((x) => ({ id: x.id, name: x.name })));
      }
      return;
    }
    // leave
    if (Math.hypot(s.tx, s.ty) >= town.radius - 1.6) {
      s.mode = 'world';
      s.wx = town.x;
      s.wy = town.y + town.radius + 1;
      s.town = undefined;
      this.lastTile = '';
      this.toast(`Left ${town.name}.`);
      this.save(false);
      this.updateHud();
    }
  }

  private openTravel(current: TownDef): void {
    this.mode = 'panel';
    const panel = el('<div class="menu-screen screen"></div>');
    const visited = this.db.world.towns.filter((t) => this.state.visited.includes(t.id));
    panel.appendChild(el(`
      <div class="menu-header">
        <div class="menu-tabs"><span class="tab active">Threadway Travel</span></div>
        <div class="menu-meta">woven roads you have walked</div>
        <button class="btn tiny ghost" data-close>✕</button>
      </div>
    `));
    const bodyEl = el('<div class="menu-body"><div class="bag-list"></div></div>');
    panel.appendChild(bodyEl);
    const list = bodyEl.querySelector('.bag-list') as HTMLElement;
    for (const t of visited) {
      const row = el(`
        <div class="bag-row">
          <div><b>${t.name}</b><div class="tiny">${t.biome} · ${t.faction}</div></div>
          <div class="bag-right">${t.id === current.id ? '<span class="tiny">you are here</span>' : '<button class="btn tiny">Travel</button>'}</div>
        </div>
      `);
      row.querySelector('button')?.addEventListener('click', () => {
        this.state.mode = 'world';
        this.state.town = undefined;
        this.state.wx = t.x;
        this.state.wy = t.y + t.radius + 1;
        this.lastTile = '';
        panel.remove();
        this.mode = 'world';
        this.toast(`The threadway spits you out near ${t.name}.`);
        this.save(true);
        this.updateHud();
      });
      list.appendChild(row);
    }
    panel.querySelector('[data-close]')?.addEventListener('click', () => {
      panel.remove();
      this.mode = 'world';
      this.updateHud();
    });
    this.overlay.appendChild(panel);
  }

  private openShopChooser(shops: { id: string; name: string }[]): void {
    const panel = el('<div class="menu-screen screen"></div>');
    panel.appendChild(el(`
      <div class="menu-header">
        <div class="menu-tabs"><span class="tab active">Market Row</span></div>
        <div class="menu-meta">pick a stall</div>
        <button class="btn tiny ghost" data-close>✕</button>
      </div>
    `));
    const bodyEl = el('<div class="menu-body"><div class="bag-list"></div></div>');
    panel.appendChild(bodyEl);
    const list = bodyEl.querySelector('.bag-list') as HTMLElement;
    for (const sh of shops) {
      const row = el(`
        <div class="bag-row"><div><b>${sh.name}</b></div>
        <div class="bag-right"><button class="btn tiny">Enter</button></div></div>
      `);
      row.querySelector('button')?.addEventListener('click', () => {
        panel.remove();
        openShop(this.overlay, this.menuDeps(), sh.id);
      });
      list.appendChild(row);
    }
    panel.querySelector('[data-close]')?.addEventListener('click', () => {
      panel.remove();
      this.mode = 'world';
      this.updateHud();
    });
    this.overlay.appendChild(panel);
  }

  private openMenuPanel(): void {
    if (this.mode !== 'world') return;
    this.mode = 'panel';
    openMenu(this.overlay, this.menuDeps());
  }

  private openPanel(build: () => void): void {
    if (this.mode !== 'world') return;
    this.mode = 'panel';
    build();
  }

  /* ---------------------------------------------------------- gather */

  private gatherAt(x: number, y: number, node: { kind: string; tier: number }): void {
    const s = this.state;
    const lootId = gatherLootId(node.kind, node.tier);
    const table = this.db.loot.find((l) => l.id === lootId)
      ?? this.db.loot.find((l) => l.id.startsWith(`lt_node_${node.kind}`));
    if (!table) {
      this.toast('Nothing yieldable here.');
      s.flags[`node_${x}_${y}`] = s.steps;
      return;
    }
    const ev = this.db.events.find((e) => e.id === s.event);
    const boost = ev?.effects.gatherBoost;
    const skill = gatherSkill(node.kind);
    const gained = this.rollLoot(table, 'Gathered', boost && boost.skill === skill ? boost.mult : 1);
    s.flags[`node_${x}_${y}`] = s.steps;
    const xp = Math.round((3 + node.tier * 2) * (boost && boost.skill === skill ? boost.mult : 1));
    if (skill && gained.length > 0) {
      s.skills[skill] = (s.skills[skill] ?? 0) + xp;
      const def = this.db.skills.find((x2) => x2.id === skill);
      if (def) this.toast(`${def.name} +${xp} xp`);
    }
    for (const item of gained) {
      for (const t of this.notify({ kind: 'gather', item })) this.toast(t);
    }
    this.save(false);
  }

  private rollLoot(table: LootTable, label: string, mult = 1): string[] {
    const total = table.entries.reduce((a, e) => a + e.weight, 0);
    const drops: string[] = [];
    const rolls = 1 + (Math.random() < 0.3 ? 1 : 0);
    for (let i = 0; i < rolls; i++) {
      let r = Math.random() * total;
      for (const e of table.entries) {
        r -= e.weight;
        if (r <= 0) {
          const qty = e.minQty + Math.floor(Math.random() * (e.maxQty - e.minQty + 1));
          const n = Math.max(1, Math.round(qty * mult));
          addItem(this.state, e.item, n);
          const name = this.db.itemsById.get(e.item)?.name ?? e.item;
          this.toast(`${label}: ${name} ×${n}`);
          drops.push(e.item);
          break;
        }
      }
    }
    return drops;
  }

  /* --------------------------------------------------------- helpers */

  private currentTown(): TownDef | null {
    if (this.state.mode !== 'town' || !this.state.town) return null;
    return this.db.world.towns.find((t) => t.id === this.state.town) ?? null;
  }

  private currentBiome(): string {
    const s = this.state;
    if (s.mode === 'town' && s.town) {
      return this.db.world.towns.find((t) => t.id === s.town)?.biome ?? 'meadow';
    }
    return this.view.worldGen().tile(Math.round(s.wx), Math.round(s.wy)).biome;
  }

  private townNpcs(town: TownDef): NpcDraw[] {
    const cached = this.npcCache.get(town.id);
    if (cached) return cached;
    const chars = this.db.characters
      .filter((c) => c.town === town.id)
      .sort((a, b) => rankStory(a) - rankStory(b))
      .slice(0, 7);
    const list: NpcDraw[] = chars.map((c, i) => {
      const ang = (i / Math.max(1, chars.length)) * Math.PI * 2 + (town.x % 7);
      const rad = 3.6 + ((town.y * 13 + i * 7) % 4);
      return {
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad,
        appearance: c.appearance,
        name: c.name,
      };
    });
    this.npcCache.set(town.id, list);
    return list;
  }

  private townNpcChar(town: TownDef): CharacterDef | null {
    const s = this.state;
    const npcs = this.townNpcs(town);
    for (let i = 0; i < npcs.length; i++) {
      const n = npcs[i];
      if (Math.hypot(n.x - s.tx, n.y - s.ty) < 1.9) {
        const chars = this.db.characters
          .filter((c) => c.town === town.id)
          .sort((a, b) => rankStory(a) - rankStory(b))
          .slice(0, 7);
        return chars[i] ?? null;
      }
    }
    return null;
  }

  private updateHud(): void {
    if (!this.state || !this.db) return;
    const place = this.hud.querySelector('#hud-place');
    const motes = this.hud.querySelector('#hud-motes');
    const eventEl = this.hud.querySelector('#hud-event');
    const campBtn = this.hud.querySelector('#btn-camp') as HTMLElement | null;
    if (this.state.mode === 'town' && this.state.town) {
      const t = this.db.world.towns.find((x) => x.id === this.state.town);
      if (place) place.textContent = t ? `${t.name}` : 'town';
      if (campBtn) campBtn.hidden = true;
    } else {
      const b = this.view?.worldGen().tile(Math.round(this.state.wx), Math.round(this.state.wy)).biome;
      const bd = this.db.biomes.find((x) => x.id === b);
      if (place) place.textContent = bd?.name ?? b ?? 'the wilds';
      if (campBtn) campBtn.hidden = false;
    }
    if (motes) motes.textContent = `${this.state.coins} ◈`;
    const ev = this.db.events.find((e) => e.id === this.state.event);
    if (eventEl) eventEl.textContent = ev ? `✧ ${ev.name}` : '';
  }

  /* ---------------------------------------------------------- drawing */

  private drawWorld(time: number): void {
    const s = this.state;
    const inTown = s.mode === 'town';
    const camX = inTown ? s.tx : s.wx;
    const camY = inTown ? s.ty : s.wy;
    const npcs = inTown && s.town ? this.townNpcs(this.db.world.towns.find((t) => t.id === s.town)!) : [];
    this.view.draw({
      state: s,
      camX,
      camY,
      player: { x: inTown ? s.tx : s.wx, y: inTown ? s.ty : s.wy, facing: s.facing, step: this.stepPhase },
      npcs,
      time,
      interactHint: this.hint,
    });
    if (this.mode !== 'world') {
      // dim under panels
      const ctx = (document.getElementById('world') as HTMLCanvasElement).getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'rgba(8,12,20,0.55)';
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      }
    }
  }

  /* ---------------------------------------------------------- endings */

  private showEnding(endingId: string): void {
    this.mode = 'ending';
    this.save(true);
    const mins = Math.floor((Date.now() - this.state.startedAt) / 60000);
    const caught = Object.values(this.state.dex).filter((d) => d.caught).length;
    const quests = Object.values(this.state.quests).filter((q) => q.done).length;
    const overlay = el(`
      <div class="ending">
        <div class="ending-card">
          <h1>THE LOOM REWEAVES</h1>
          <p>
            The three Seals braid themselves whole again. The Frayhand's scream
            unravels into a single silver thread, and the wilds exhale.
            Your name settles into the Loomregister, quiet and permanent.
          </p>
          <p class="tiny">
            Ending “${endingId}” · ${caught} species caught · ${quests} quests resolved ·
            ${this.state.caughtTotal} bindings · ${mins} minutes · ${this.state.steps} steps
          </p>
          <button class="btn big" data-continue>Keep weaving ▸</button>
        </div>
      </div>
    `);
    overlay.querySelector('[data-continue]')?.addEventListener('click', () => {
      overlay.remove();
      this.mode = 'world';
      this.updateHud();
    });
    this.overlay.appendChild(overlay);
  }
}

/* ------------------------------------------------------------ helpers */

function hashName(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rankStory(c: CharacterDef): number {
  if (c.storyTag) return 0;
  if (c.trainer) return 1;
  if (c.role === 'questGiver') return 2;
  if (c.role === 'merchant') return 3;
  return 5;
}

function seeSpeciesFoes(db: ContentDB, state: GameState, team: CreatureInstance[]): void {
  for (const inst of team) {
    const sp = db.speciesById.get(inst.speciesId);
    if (sp) seeSpecies(state, sp.id);
  }
}

function gatherLootId(kind: string, tier: number): string {
  const map: Record<string, string> = {
    tree: 'tree', oreVein: 'ore', herbPatch: 'herb', berryBush: 'bush',
    mushroom: 'mushroom', fishing: 'fish', kelp: 'kelp', driftwood: 'driftwood',
    shell: 'shell', crystal: 'crystal', scrap: 'scrap',
  };
  const k = map[kind] ?? kind;
  if (k === 'bush' || k === 'kelp' || k === 'driftwood' || k === 'shell') return `lt_node_${k}`;
  return `lt_node_${k}_t${Math.min(3, Math.max(1, tier))}`;
}

function gatherSkill(kind: string): string | null {
  const map: Record<string, string> = {
    tree: 'logging', oreVein: 'mining', herbPatch: 'herbalism', berryBush: 'foraging',
    mushroom: 'foraging', fishing: 'fishing', kelp: 'fishing', driftwood: 'foraging',
    shell: 'foraging', crystal: 'mining', scrap: 'mining',
  };
  return map[kind] ?? null;
}

/* ------------------------------------------------------------- launch */

const game = new Game();
void game.boot();
export { game, Game };
