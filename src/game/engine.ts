/**
 * MYTHWEAVE battle engine — pure, deterministic-with-seed, testable logic.
 *
 * Semantics (documented deliberately):
 *  - 1v1 active battles; trainer/rift/boss fights chain their benches.
 *  - Damage: standard level/atk/def formula, STAB ×1.5, type chart, crit ×1.5
 *    (1/16, boosted by abilities), roll 0.85–1.0, weather type modifiers.
 *  - Status: scorch (1/16 chip), toxin (growing chip), static (25% full
 *    para + half speed), frost (chip + 15% skip + ¾ speed), lull (sleep 1–3
 *    turns), frenzy (confusion: 33% self-hit at 40% power, 2–4 turns).
 *  - Abilities: a practical subset of AbilityOp hooks (damage/status/entry/
 *    passive). Unimplemented hooks are inert but never crash.
 *  - Capture: wild only; sigil bonus × status bonus, 4 shake checks.
 */
import type {
  AbilityDef, AbilityHook, EvolutionDef, ItemDef, MoveDef, SpeciesDef,
  StatusAilment, StatKey, TypeId, WeatherId,
} from '../content/schema.ts';

/* ------------------------------------------------------------------ rng */

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pickInt = (rng: Rng, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1));

/* ------------------------------------------------------- instances */

export interface KnownMove { id: string; pp: number }

export interface CreatureInstance {
  uid: string;
  speciesId: string;
  nickname?: string;
  level: number;
  exp: number;
  friendship: number;
  moves: KnownMove[];
  status: StatusAilment | null;
  /** status-specific counters (toxin stacks, lull turns) */
  statusData: number;
  /** persistent current HP between battles; undefined = full */
  hp?: number;
  formId?: string;
  caughtWith?: string;
  shiny?: boolean;
}

let uidCounter = 0;
export function newCreature(species: SpeciesDef, level: number, rng: Rng): CreatureInstance {
  const learned = species.levelMoves.filter((lm) => lm.level <= level).map((lm) => lm.move);
  const chosen: string[] = [];
  // prefer a spread: take the latest moves first, keep ≤4
  for (let i = learned.length - 1; i >= 0 && chosen.length < 4; i--) {
    if (!chosen.includes(learned[i])) chosen.unshift(learned[i]);
  }
  if (chosen.length === 0 && species.tutorMoves.length) chosen.push(species.tutorMoves[0]);
  return {
    uid: `c${++uidCounter}_${Math.floor(rng() * 1e9).toString(36)}`,
    speciesId: species.id,
    level,
    exp: 0,
    friendship: rng() < 0.3 ? 80 : 40,
    moves: chosen.map((id) => ({ id, pp: 0 })), // pp filled by makeBattler
    status: null,
    statusData: 0,
  };
}

/* ------------------------------------------------------- stats/curves */

export interface Stats { hp: number; atk: number; def: number; spatk: number; spdef: number; spd: number }

export function statsAtLevel(species: SpeciesDef, level: number): Stats {
  const b = species.baseStats;
  const o = (base: number): number => Math.floor((2 * base * level) / 100) + 5;
  return {
    hp: Math.floor((2 * b.hp * level) / 100) + level + 10,
    atk: o(b.atk), def: o(b.def), spatk: o(b.spatk), spdef: o(b.spdef), spd: o(b.spd),
  };
}

/** Exp required to go from `level` to `level + 1`. */
export function expToNext(growth: SpeciesDef['growth'], level: number): number {
  const n = level + 1;
  switch (growth) {
    case 'fast': return Math.floor((4 * n ** 3) / 5);
    case 'slow': return Math.floor((5 * n ** 3) / 4);
    case 'mediumFast': return n ** 3;
    case 'mediumSlow': return Math.floor(6 * n ** 3 / 5 - 15 * n * n + 100 * n - 140);
    case 'erratic': {
      if (n < 50) return Math.floor((n ** 3 * (100 - n)) / 50);
      if (n < 68) return Math.floor((n ** 3 * (150 - n)) / 100);
      if (n < 98) return Math.floor((n ** 3 * Math.floor((1911 - 10 * n) / 3)) / 500);
      return Math.floor((n ** 3 * (160 - n)) / 100);
    }
    case 'fluctuating': {
      if (n < 15) return Math.floor((n ** 3 * (Math.floor((n + 1) / 3) + 24)) / 50);
      if (n < 36) return Math.floor((n ** 3 * (n + 14)) / 50);
      return Math.floor((n ** 3 * (Math.floor(n / 2) + 32)) / 50);
    }
  }
}

/* ------------------------------------------------------- battlers */

export interface BattlerMove { id: string; pp: number; maxPp: number }

export interface Battler {
  inst: CreatureInstance;
  species: SpeciesDef;
  level: number;
  hp: number;
  maxHp: number;
  stats: Stats;
  stages: Partial<Record<StatKey, number>>;
  confusion: number;      // turns remaining
  flinched: boolean;
  protectedTurn: boolean;
  endureUsed: boolean;
  secondWindUsed: boolean;
  ability: AbilityDef;
  moves: BattlerMove[];
  /** battle-only volatile status for foes is stored on inst too (persisted). */
}

export interface BattleSide {
  team: Battler[];
  active: number;
  participated: Set<string>; // uids that gained exp
}

export type BattleKind = 'wild' | 'trainer' | 'boss';

export interface BattleState {
  kind: BattleKind;
  battleId?: string;              // for scripted battles
  player: BattleSide;
  foe: BattleSide;
  weather: WeatherId;
  turn: number;
  log: string[];
  result: 'ongoing' | 'win' | 'lose' | 'caught' | 'fled';
  canCapture: boolean;
  canFlee: boolean;
  awaitingSwitch: boolean;        // player active fainted, must switch
  rewards?: { coins: number; exp: number; items: { item: string; qty: number }[] };
  escapeAttempts: number;
}

export interface BattleContext {
  chart: Record<string, Record<string, number>>;
  movesById: Map<string, MoveDef>;
  itemsById: Map<string, ItemDef>;
  abilitiesById: Map<string, AbilityDef>;
  speciesById: Map<string, SpeciesDef>;
  rng: Rng;
}

/* ------------------------------------------------------- helpers */

const STAGE_MULT = (n: number): number => (n >= 0 ? (2 + n) / 2 : 2 / (2 - n));

const clampStage = (n: number): number => Math.max(-6, Math.min(6, n));

export function typeMultiplier(ctx: BattleContext, moveType: TypeId, defenderTypes: TypeId[]): number {
  let m = 1;
  const row = ctx.chart[moveType];
  for (const t of defenderTypes) m *= row?.[t] ?? 1;
  return m;
}

function abilityHooks(ability: AbilityDef | undefined, trigger: AbilityHook['trigger']): AbilityHook[] {
  return ability ? ability.hooks.filter((h) => h.trigger === trigger || (trigger === 'passive' && h.trigger === 'passive')) : [];
}

function hookParam(h: AbilityHook, key: string, dflt: number): number {
  const v = h.params?.[key];
  return typeof v === 'number' ? v : dflt;
}
function hookStr(h: AbilityHook, key: string, dflt: string): string {
  const v = h.params?.[key];
  return typeof v === 'string' ? v : dflt;
}

export function makeBattlerFor(inst: CreatureInstance, ctx: BattleContext): Battler {
  const species = ctx.speciesById.get(inst.speciesId);
  if (!species) throw new Error(`unknown species ${inst.speciesId}`);
  const stats = statsAtLevel(species, inst.level);
  const moves: BattlerMove[] = inst.moves.map((km) => {
    const def = ctx.movesById.get(km.id);
    const maxPp = def?.pp ?? 5;
    return { id: km.id, pp: Math.min(km.pp || maxPp, maxPp), maxPp };
  });
  if (moves.length === 0) {
    const fallback = species.tutorMoves[0] ?? species.levelMoves[0]?.move;
    if (fallback) {
      const def = ctx.movesById.get(fallback);
      moves.push({ id: fallback, pp: def?.pp ?? 5, maxPp: def?.pp ?? 5 });
      inst.moves = [{ id: fallback, pp: def?.pp ?? 5 }];
    }
  }
  const abId = species.abilities.common[0] ?? 'ab_keeneye';
  const curHp = Math.max(1, Math.min(inst.hp ?? stats.hp, stats.hp));
  inst.hp = curHp;
  return {
    inst, species, level: inst.level,
    hp: curHp,
    maxHp: stats.hp, stats,
    stages: {}, confusion: 0, flinched: false, protectedTurn: false,
    endureUsed: false, secondWindUsed: false,
    ability: ctx.abilitiesById.get(abId) ?? { id: abId, name: 'Keen Eye', description: '', tier: 1, hooks: [] },
    moves,
  };
}

function log(state: BattleState, line: string): void {
  state.log.push(line);
}

function effectiveSpeed(b: Battler): number {
  let s = b.stats.spd * STAGE_MULT(b.stages.spd ?? 0);
  if (b.inst.status === 'static') s *= 0.5;
  if (b.inst.status === 'frost') s *= 0.75;
  return s;
}

function canAct(rng: Rng, b: Battler, state: BattleState): boolean {
  const s = b.inst;
  if (s.status === 'static' && rng() < 0.25) { log(state, `${name(b)} is paralysed and cannot move!`); return false; }
  if (s.status === 'frost' && rng() < 0.15) { log(state, `${name(b)} is frozen solid!`); return false; }
  if (s.status === 'lull') {
    s.statusData -= 1;
    if (s.statusData <= 0 || rng() < 1 / 3) {
      s.status = null; s.statusData = 0;
      log(state, `${name(b)} woke up!`);
    } else {
      log(state, `${name(b)} is fast asleep.`);
      return false;
    }
  }
  if (b.confusion > 0) {
    b.confusion -= 1;
    if (rng() < 0.33) {
      log(state, `${name(b)} is confused and hurts itself!`);
      return false; // self-damage handled by caller via confusionHit
    }
    if (b.confusion === 0) log(state, `${name(b)} snapped out of confusion.`);
  }
  if (b.flinched) {
    b.flinched = false;
    log(state, `${name(b)} flinched and couldn't move!`);
    return false;
  }
  return true;
}

function name(b: Battler): string { return b.inst.nickname ?? b.species.name; }

/* ------------------------------------------------------- damage */

export interface HitResult { damage: number; mult: number; crit: boolean; missed: boolean }

export function computeHit(
  attacker: Battler, defender: Battler, move: MoveDef, ctx: BattleContext, state: BattleState,
): HitResult {
  const mult = typeMultiplier(ctx, move.type, defender.species.types);
  if (mult === 0) return { damage: 0, mult: 0, crit: false, missed: false };

  // accuracy
  const pinpoint = abilityHooks(attacker.ability, 'passive').find((h) => h.op === 'pinpoint' && (h.chance ?? 0) > ctx.rng());
  if (move.accuracy > 0 && !pinpoint) {
    let acc = move.accuracy / 100;
    if (attacker.inst.status === 'frost') acc *= 0.9;
    if (ctx.rng() > acc) return { damage: 0, mult, crit: false, missed: true };
  }

  const critChance = 1 / 16 + abilityHooks(attacker.ability, 'passive')
    .filter((h) => h.op === 'critBoost').reduce((n, h) => n + hookParam(h, 'chance', 0), 0);
  const crit = ctx.rng() < critChance;

  const atkStat = move.category === 'physical' ? attacker.stats.atk : attacker.stats.spatk;
  const defStat = move.category === 'physical' ? defender.stats.def : defender.stats.spdef;
  const atk = atkStat * STAGE_MULT((attacker.stages[move.category === 'physical' ? 'atk' : 'spatk'] ?? 0)) * (crit ? 1.5 : 1);
  const def = defStat * STAGE_MULT(defender.stages[move.category === 'physical' ? 'def' : 'spdef'] ?? 0);

  let power = move.power;
  if (move.category === 'status') power = 0;

  let dmg = 0;
  if (power > 0) {
    dmg = Math.floor((((2 * attacker.level / 5 + 2) * power * (atk / Math.max(1, def))) / 50) + 2);
    // STAB
    if (attacker.species.types.includes(move.type)) dmg = Math.floor(dmg * 1.5);
    // weather
    const w = state.weather;
    if (w === 'sun' && move.type === 'ember') dmg = Math.floor(dmg * 1.1);
    if (w === 'sun' && move.type === 'tidal') dmg = Math.floor(dmg * 0.9);
    if (w === 'rain' && move.type === 'tidal') dmg = Math.floor(dmg * 1.1);
    if (w === 'rain' && move.type === 'ember') dmg = Math.floor(dmg * 0.9);
    if (w === 'hail' && move.type === 'frost') dmg = Math.floor(dmg * 1.1);
    if (w === 'sand' && move.type === 'stone') dmg = Math.floor(dmg * 1.1);
    // ability damage mods
    for (const h of abilityHooks(attacker.ability, 'passive')) {
      if (h.op === 'damageBoost') {
        const t = hookStr(h, 'type', '');
        if (!t || t === move.type) dmg = Math.floor(dmg * hookParam(h, 'mult', 1));
      }
      if (h.op === 'weatherBoost' && hookStr(h, 'weather', '') === state.weather) {
        const t = hookStr(h, 'type', '');
        if (!t || t === move.type) dmg = Math.floor(dmg * hookParam(h, 'mult', 1));
      }
    }
    for (const h of abilityHooks(defender.ability, 'passive')) {
      if (h.op === 'damageReduce') {
        const t = hookStr(h, 'type', '');
        if (!t || t === move.type) dmg = Math.floor(dmg * hookParam(h, 'mult', 1));
      }
      if (h.op === 'typeImmunity' && hookStr(h, 'type', '') === move.type) return { damage: 0, mult: 0, crit, missed: false };
    }
    // roll
    dmg = Math.floor(dmg * (0.85 + ctx.rng() * 0.15));
    if (crit) dmg = Math.floor(dmg * 1.5);
    dmg = Math.max(1, dmg);
    dmg = Math.floor(dmg * mult);
    if (mult >= 2 && dmg > 0) log(state, "It's super effective!");
    if (mult < 1 && mult > 0) log(state, "It's not very effective...");
  }
  return { damage: dmg, mult, crit, missed: false };
}

function applyDamage(state: BattleState, target: Battler, dmg: number, ctx: BattleContext): boolean {
  // endure
  if (dmg >= target.hp && !target.endureUsed) {
    const endure = abilityHooks(target.ability, 'passive').find((h) => h.op === 'endure' && (h.chance ?? 1) >= ctx.rng());
    if (endure) {
      target.endureUsed = true;
      dmg = target.hp - 1;
      log(state, `${name(target)} endured the hit!`);
    }
  }
  target.hp = Math.max(0, target.hp - dmg);
  // healOnHit for attacker is handled by caller
  return target.hp === 0;
}

/* ------------------------------------------------------- status */

function applyStatus(ctx: BattleContext, state: BattleState, target: Battler, status: StatusAilment, chance: number): boolean {
  if (target.inst.status !== null) return false;
  const immune = abilityHooks(target.ability, 'passive').some((h) => h.op === 'statusImmunity' && hookStr(h, 'status', '') === status);
  if (immune) { log(state, `${name(target)}'s ability blocked the status!`); return false; }
  if (ctx.rng() >= chance) return false;
  target.inst.status = status;
  target.inst.statusData = status === 'toxin' ? 1 : status === 'lull' ? pickInt(ctx.rng, 2, 3) : 0;
  const labels: Record<StatusAilment, string> = {
    scorch: 'was scorched', toxin: 'was poisoned', static: 'was paralysed',
    lull: 'fell asleep', frost: 'was frozen', frenzy: 'became confused',
  };
  if (status === 'frenzy') { target.confusion = pickInt(ctx.rng, 2, 4); target.inst.status = null; }
  log(state, `${name(target)} ${labels[status]}!`);
  return true;
}

export function endOfTurnStatus(state: BattleState, b: Battler, ctx: BattleContext): void {
  if (b.hp <= 0) return;
  const s = b.inst;
  if (s.status === 'scorch') {
    const d = Math.max(1, Math.floor(b.maxHp / 16));
    log(state, `${name(b)} is hurt by its scorch!`);
    applyDamage(state, b, d, ctx);
  } else if (s.status === 'toxin') {
    const d = Math.max(1, Math.floor((b.maxHp * Math.min(s.statusData, 15)) / 16));
    s.statusData = Math.min(15, s.statusData + 1);
    log(state, `${name(b)} is hurt by poison!`);
    applyDamage(state, b, d, ctx);
  } else if (s.status === 'frost') {
    const d = Math.max(1, Math.floor(b.maxHp / 16));
    log(state, `${name(b)} is hurt by frostbite!`);
    applyDamage(state, b, d, ctx);
  }
  // passive heal per turn
  for (const h of abilityHooks(b.ability, 'passive')) {
    if (h.op === 'healPerTurn' && b.hp > 0 && b.hp < b.maxHp) {
      const heal = Math.max(1, Math.floor(b.maxHp * hookParam(h, 'frac', 0.06)));
      b.hp = Math.min(b.maxHp, b.hp + heal);
      log(state, `${name(b)} recovered a little HP.`);
    }
    if (h.op === 'secondWind' && !b.secondWindUsed && b.hp > 0 && b.hp < b.maxHp * 0.25) {
      b.secondWindUsed = true;
      b.hp = Math.min(b.maxHp, b.hp + Math.floor(b.maxHp * hookParam(h, 'frac', 0.25)));
      log(state, `${name(b)} found its second wind!`);
    }
  }
}

/* ------------------------------------------------------- move use */

function useMove(
  state: BattleState, user: Battler, target: Battler, moveId: string, ctx: BattleContext,
): void {
  const move = ctx.movesById.get(moveId);
  if (!move) { log(state, 'But nothing happened!'); return; }
  const slot = user.moves.find((m) => m.id === moveId);
  if (slot) {
    if (slot.pp <= 0) { log(state, 'No PP left!'); return; }
    slot.pp -= 1;
  }
  log(state, `${name(user)} used ${move.name}!`);

  // protect
  if (move.effects.some((e) => e.op === 'protect')) {
    user.protectedTurn = true;
  }

  const hit = computeHit(user, target, move, ctx, state);
  if (hit.missed) { log(state, `${name(user)}'s attack missed!`); return; }

  let totalDealt = 0;
  let hits = 1;
  const multi = move.effects.find((e) => e.op === 'multiHit');
  if (multi && hit.damage > 0) hits = pickInt(ctx.rng, multi.min, multi.max);

  for (let i = 0; i < hits; i++) {
    if (target.hp <= 0) break;
    if (target.protectedTurn && i === 0) { log(state, `${name(target)} protected itself!`); break; }

    let dmg = hit.damage;
    for (const e of move.effects) {
      if (e.op === 'fixedDamage' && i === 0) dmg = e.amount;
      if (e.op === 'percentDamage' && i === 0) dmg = Math.max(1, Math.floor(target.maxHp * e.frac));
      if (e.op === 'drainMax' && i === 0) dmg = Math.max(1, Math.floor((user.maxHp - user.hp) * e.frac));
    }
    if (move.category === 'status') dmg = 0;

    if (dmg > 0) {
      const fainted = applyDamage(state, target, dmg, ctx);
      totalDealt += dmg;
      if (hits > 1) log(state, `Hit ${i + 1} times!`);
      if (fainted) { log(state, `${name(target)} fainted!`); break; }
      // contact ability: statusOnContact
      if (move.contact) {
        for (const h of abilityHooks(target.ability, 'passive')) {
          if (h.op === 'statusOnContact' && ctx.rng() < (h.chance ?? 0)) {
            applyStatus(ctx, state, user, hookStr(h, 'status', 'scorch') as StatusAilment, 1);
          }
        }
      }
      // healOnHit
      for (const h of abilityHooks(user.ability, 'passive')) {
        if (h.op === 'healOnHit' && user.hp < user.maxHp) {
          user.hp = Math.min(user.maxHp, user.hp + Math.max(1, Math.floor(dmg * hookParam(h, 'frac', 0.1))));
        }
      }
    }
  }

  // secondary effects (once)
  for (const e of move.effects) {
    if (target.hp <= 0 && e.op !== 'heal' && e.op !== 'cureStatus') break;
    switch (e.op) {
      case 'heal': {
        const heal = Math.max(1, Math.floor(user.maxHp * e.frac));
        user.hp = Math.min(user.maxHp, user.hp + heal);
        log(state, `${name(user)} recovered HP.`);
        break;
      }
      case 'drain': {
        const heal = Math.max(1, Math.floor(totalDealt * e.frac));
        if (heal > 0) { user.hp = Math.min(user.maxHp, user.hp + heal); log(state, `${name(user)} drained energy!`); }
        break;
      }
      case 'recoil': {
        const rec = Math.max(1, Math.floor(totalDealt * e.frac));
        if (totalDealt > 0) { log(state, `${name(user)} was hurt by recoil!`); applyDamage(state, user, rec, ctx); }
        break;
      }
      case 'applyStatus':
        applyStatus(ctx, state, target, e.status, e.chance);
        break;
      case 'boost': {
        const who = e.target === 'self' ? user : target;
        if (e.chance !== undefined && ctx.rng() > e.chance) break;
        const cur = who.stages[e.stat] ?? 0;
        who.stages[e.stat] = clampStage(cur + e.stages);
        const dir = e.stages > 0 ? 'rose' : 'fell';
        log(state, `${name(who)}'s ${e.stat.toUpperCase()} ${dir}!`);
        break;
      }
      case 'flinch':
        if (ctx.rng() < e.chance) target.flinched = true;
        break;
      case 'confuse':
        if (ctx.rng() < e.chance && target.confusion === 0) {
          target.confusion = pickInt(ctx.rng, 2, 4);
          log(state, `${name(target)} became confused!`);
        }
        break;
      case 'weather':
        if (e.chance === undefined || ctx.rng() < e.chance) {
          state.weather = e.weather;
          log(state, `The weather turned ${e.weather}!`);
        }
        break;
      case 'cureStatus':
        if (user.inst.status !== null || user.confusion > 0) {
          user.inst.status = null; user.inst.statusData = 0; user.confusion = 0;
          log(state, `${name(user)} was cured!`);
        }
        break;
      case 'cleanse':
        user.inst.status = null; user.inst.statusData = 0; user.confusion = 0;
        break;
      case 'critRate':
        // crit is rolled in computeHit via ability hooks; move-level critRate
        // stages are intentionally inert in this slice
        break;
      case 'copyStats':
        user.stages = { ...target.stages };
        log(state, `${name(user)} copied ${name(target)}'s stat changes!`);
        break;
      case 'pivot':
        // handled by caller via returned flag
        break;
      default:
        break;
    }
  }
}

/* ------------------------------------------------------- create */

export interface CreateBattleOpts {
  kind: BattleKind;
  battleId?: string;
  playerTeam: CreatureInstance[];
  foeTeam: CreatureInstance[];
  canCapture?: boolean;
  canFlee?: boolean;
  weather?: WeatherId;
  rewards?: BattleState['rewards'];
}

export function createBattle(opts: CreateBattleOpts, ctx: BattleContext): BattleState {
  const mk = (insts: CreatureInstance[]): BattleSide => ({
    team: insts.map((i) => makeBattlerFor(i, ctx)),
    active: 0,
    participated: new Set(),
  });
  const state: BattleState = {
    kind: opts.kind,
    battleId: opts.battleId,
    player: mk(opts.playerTeam),
    foe: mk(opts.foeTeam),
    weather: opts.weather ?? 'none',
    turn: 1,
    log: [],
    result: 'ongoing',
    canCapture: opts.canCapture ?? opts.kind === 'wild',
    canFlee: opts.canFlee ?? opts.kind === 'wild',
    awaitingSwitch: false,
    rewards: opts.rewards,
    escapeAttempts: 0,
  };
  // entry hooks
  for (const side of [state.player, state.foe]) {
    const b = side.team[side.active];
    for (const h of abilityHooks(b.ability, 'battleStart')) {
      if (h.op === 'statBoost') {
        const stat = hookStr(h, 'stat', 'atk') as StatKey;
        b.stages[stat] = clampStage((b.stages[stat] ?? 0) + hookParam(h, 'stages', 1));
        log(state, `${name(b)}'s ${stat.toUpperCase()} rose on entry!`);
      }
      if (h.op === 'weatherSummon') {
        state.weather = hookStr(h, 'weather', 'none') as WeatherId;
        log(state, `The weather turned ${state.weather}!`);
      }
    }
  }
  log(state, opts.kind === 'wild' ? 'A wild encounter!' : 'The battle begins!');
  return state;
}

/* ------------------------------------------------------- actions */

export type BattleAction =
  | { type: 'move'; index: number }
  | { type: 'switch'; index: number }
  | { type: 'item'; item: string }
  | { type: 'capture'; item: string }
  | { type: 'run' };

export function activeOf(side: BattleSide): Battler { return side.team[side.active]; }

function firstHealthy(side: BattleSide): number {
  return side.team.findIndex((b) => b.hp > 0);
}

function aiChooseMove(state: BattleState, ctx: BattleContext): number {
  const user = activeOf(state.foe);
  const target = activeOf(state.player);
  let best = 0;
  let bestScore = -1;
  for (let i = 0; i < user.moves.length; i++) {
    const m = ctx.movesById.get(user.moves[i].id);
    if (!m || user.moves[i].pp <= 0) continue;
    let score = 0;
    if (m.category !== 'status' && m.power > 0) {
      const mult = typeMultiplier(ctx, m.type, target.species.types);
      const stab = user.species.types.includes(m.type) ? 1.5 : 1;
      score = m.power * mult * stab * (m.accuracy > 0 ? m.accuracy / 100 : 1);
    } else {
      score = 35;
      if (m.effects.some((e) => e.op === 'applyStatus') && target.inst.status === null) score = 70;
      if (m.effects.some((e) => e.op === 'heal') && user.hp < user.maxHp * 0.5) score = 90;
      if (m.effects.some((e) => e.op === 'boost')) score = 55;
    }
    score *= 0.85 + ctx.rng() * 0.3;
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}

function tryRun(state: BattleState, ctx: BattleContext): void {
  const p = activeOf(state.player);
  const f = activeOf(state.foe);
  state.escapeAttempts += 1;
  let chance = 0.5 + (effectiveSpeed(p) - effectiveSpeed(f)) / 100 - state.escapeAttempts * 0.08;
  for (const h of abilityHooks(p.ability, 'passive')) {
    if (h.op === 'escapeBoost') chance *= hookParam(h, 'mult', 1);
  }
  chance = Math.max(0.1, Math.min(0.95, chance));
  if (ctx.rng() < chance) {
    state.result = 'fled';
    log(state, 'Got away safely!');
  } else {
    log(state, "Couldn't escape!");
  }
}

function tryCapture(state: BattleState, itemId: string, ctx: BattleContext): void {
  const item = ctx.itemsById.get(itemId);
  const target = activeOf(state.foe);
  if (!item || !state.canCapture) { log(state, "Can't capture here!"); return; }
  const bonus = item.effects?.find((e) => e.op === 'captureBonus');
  // captureBonus is a binding percent (12..100) → multiplier 1.12..2.0
  const ballBonus = bonus && bonus.op === 'captureBonus' ? 1 + bonus.bonus / 100 : 1;
  let statusBonus = 1;
  if (target.inst.status === 'lull' || target.inst.status === 'frost') statusBonus = 1.35;
  else if (target.inst.status !== null) statusBonus = 1.15;
  const hpFrac = target.hp / target.maxHp;
  const rateF = Math.sqrt(Math.max(1, target.species.catchRate) / 255);
  let p = (0.18 + 0.5 * (1 - hpFrac)) * rateF * ballBonus * statusBonus;
  p = Math.max(0.02, Math.min(0.9, p));
  const caught = ctx.rng() < p;
  const shakes = caught ? 4 : Math.floor(ctx.rng() * 4);
  log(state, `You threw a ${item.name}...`);
  if (caught) {
    state.result = 'caught';
    target.inst.caughtWith = itemId;
    log(state, `Gotcha! ${name(target)} was caught!`);
  } else {
    log(state, shakes === 0 ? 'Oh no! It broke free!' : 'Aww! It appeared to be caught!');
  }
}

function applyBattleItem(state: BattleState, itemId: string, ctx: BattleContext): void {
  const item = ctx.itemsById.get(itemId);
  const b = activeOf(state.player);
  if (!item?.effects) { log(state, 'Nothing happened.'); return; }
  for (const e of item.effects) {
    switch (e.op) {
      case 'heal':
        b.hp = Math.min(b.maxHp, b.hp + e.amount);
        log(state, `${name(b)} recovered ${e.amount} HP.`);
        break;
      case 'healFrac':
        b.hp = Math.min(b.maxHp, b.hp + Math.floor(b.maxHp * e.frac));
        log(state, `${name(b)} recovered HP.`);
        break;
      case 'cure':
        b.inst.status = null; b.inst.statusData = 0; b.confusion = 0;
        log(state, `${name(b)} was cured.`);
        break;
      case 'restorePP':
        for (const m of b.moves) m.pp = Math.min(m.maxPp, m.pp + e.amount);
        log(state, `${name(b)}'s PP was restored.`);
        break;
      case 'battleBuff':
        b.stages[e.stat] = clampStage((b.stages[e.stat] ?? 0) + e.stages);
        log(state, `${name(b)}'s ${e.stat.toUpperCase()} rose!`);
        break;
      case 'escape': {
        state.escapeAttempts += 2;
        tryRun(state, ctx);
        break;
      }
      default:
        break;
    }
  }
}

function gainExp(state: BattleState, winner: Battler, loser: Battler, ctx: BattleContext): string[] {
  const events: string[] = [];
  void winner;
  const base = loser.species.baseExp;
  let gain = Math.floor((base * loser.level) / 7);
  if (state.kind !== 'wild') gain = Math.floor(gain * 1.5);
  gain = Math.max(1, gain);
  for (const b of state.player.team) {
    if (b.hp <= 0) continue;
    if (!state.player.participated.has(b.inst.uid) && b !== winner) continue;
    applyExp(b, gain, ctx, events);
  }
  winner.inst.friendship = Math.min(255, winner.inst.friendship + 1);
  return events;
}

/** Grant EXP to a battler (level ups + move learning push into `events`). */
export function applyExp(b: Battler, gain: number, ctx: BattleContext, events: string[]): void {
  if (b.level >= 100) return;
  b.inst.exp += gain;
  events.push(`${name(b)} gained ${gain} EXP.`);
  while (b.level < 100 && b.inst.exp >= expToNext(b.species.growth, b.level)) {
    b.inst.exp -= expToNext(b.species.growth, b.level);
    b.level += 1;
    b.inst.level = b.level;
    const before = b.maxHp;
    const stats = statsAtLevel(b.species, b.level);
    b.maxHp = stats.hp;
    b.hp = Math.min(stats.hp, b.hp + (stats.hp - before));
    b.stats = stats;
    events.push(`${name(b)} grew to level ${b.level}!`);
    // learn moves at this level
    for (const lm of b.species.levelMoves) {
      if (lm.level !== b.level) continue;
      if (b.inst.moves.some((m) => m.id === lm.move)) continue;
      const def = ctx.movesById.get(lm.move);
      const entry = { id: lm.move, pp: def?.pp ?? 5 };
      if (b.inst.moves.length < 4) {
        b.inst.moves.push(entry);
        b.moves.push({ id: lm.move, pp: entry.pp, maxPp: entry.pp });
        events.push(`${name(b)} learned ${def?.name ?? lm.move}!`);
      } else {
        // replace the weakest-damage known move
        let worstIdx = 0;
        let worstPow = Infinity;
        for (let i = 0; i < b.moves.length; i++) {
          const md = ctx.movesById.get(b.moves[i].id);
          const p = (md?.power ?? 0) + (md?.category === 'status' ? 10 : 0);
          if (p < worstPow) { worstPow = p; worstIdx = i; }
        }
        const forgotten = ctx.movesById.get(b.moves[worstIdx].id)?.name ?? '?';
        b.moves[worstIdx] = { id: lm.move, pp: entry.pp, maxPp: entry.pp };
        b.inst.moves[worstIdx] = entry;
        events.push(`${name(b)} forgot ${forgotten} and learned ${def?.name ?? lm.move}!`);
      }
    }
  }
}

/* ------------------------------------------------------- turn */

export interface TurnOutcome {
  state: BattleState;
  /** extra events (exp/level ups) for UI */
  events: string[];
}

/** Write live battle HP back onto the creature instances (persistence). */
export function syncBattleHp(state: BattleState): void {
  for (const side of [state.player, state.foe]) {
    for (const b of side.team) b.inst.hp = Math.max(0, Math.round(b.hp));
  }
}

export function takeTurn(state: BattleState, action: BattleAction, ctx: BattleContext): TurnOutcome {
  const out = takeTurnImpl(state, action, ctx);
  syncBattleHp(out.state);
  return out;
}

function takeTurnImpl(state: BattleState, action: BattleAction, ctx: BattleContext): TurnOutcome {
  const events: string[] = [];
  if (state.result !== 'ongoing') return { state, events };
  if (state.awaitingSwitch && action.type !== 'switch') return { state, events };

  const rng = ctx.rng;

  // non-combat actions resolve immediately
  if (action.type === 'run') {
    if (!state.canFlee) { log(state, "There's no running from this fight!"); return { state, events }; }
    tryRun(state, ctx);
    return { state, events };
  }
  if (action.type === 'capture') {
    tryCapture(state, action.item, ctx);
    return { state, events };
  }
  if (action.type === 'item') {
    applyBattleItem(state, action.item, ctx);
    if (state.result !== 'ongoing') return { state, events };
    // foe gets a free hit after item use (unless faint already)
    foeAttack(state, ctx, events);
    finishTurn(state, ctx, events);
    return { state, events };
  }
  if (action.type === 'switch') {
    if (action.index === state.player.active || action.index < 0) return { state, events };
    const target = state.player.team[action.index];
    if (!target || target.hp <= 0) return { state, events };
    state.player.active = action.index;
    state.player.participated.add(target.inst.uid);
    state.awaitingSwitch = false;
    log(state, `Go, ${name(target)}!`);
    foeAttack(state, ctx, events);
    finishTurn(state, ctx, events);
    return { state, events };
  }

  // move turn — order by priority then speed
  const playerB = activeOf(state.player);
  const foeB = activeOf(state.foe);
  const pMove = playerB.moves[action.index];
  if (!pMove) return { state, events };
  const pMoveDef = ctx.movesById.get(pMove.id);
  const foeMoveIdx = aiChooseMove(state, ctx);
  const foeMove = foeB.moves[foeMoveIdx];
  const foeMoveDef = foeMove ? ctx.movesById.get(foeMove.id) : undefined;

  const pPrio = pMoveDef?.priority ?? 0;
  const fPrio = foeMoveDef?.priority ?? 0;
  let playerFirst: boolean;
  if (pPrio !== fPrio) playerFirst = pPrio > fPrio;
  else if (effectiveSpeed(playerB) !== effectiveSpeed(foeB)) playerFirst = effectiveSpeed(playerB) > effectiveSpeed(foeB);
  else playerFirst = rng() < 0.5;

  state.player.participated.add(playerB.inst.uid);
  state.foe.participated.add(foeB.inst.uid);

  const order: Array<'player' | 'foe'> = playerFirst ? ['player', 'foe'] : ['foe', 'player'];
  for (const side of order) {
    if (state.result !== 'ongoing') break;
    const user = side === 'player' ? activeOf(state.player) : activeOf(state.foe);
    const target = side === 'player' ? activeOf(state.foe) : activeOf(state.player);
    if (user.hp <= 0 || target.hp <= 0) continue;
    if (!canAct(rng, user, state)) continue;
    const mid = side === 'player' ? pMove.id : foeMove?.id;
    if (!mid) continue;
    const before = target.hp;
    useMove(state, user, target, mid, ctx);
    void before;
    // run check after move (player only, not needed)
    if (target.hp <= 0) handleFaint(state, target, side === 'player' ? state.foe : state.player, ctx, events);
    if (user.hp <= 0) handleFaint(state, user, side === 'player' ? state.foe : state.player, ctx, events);
  }

  finishTurn(state, ctx, events);
  return { state, events };
}

function foeAttack(state: BattleState, ctx: BattleContext, events: string[]): void {
  const user = activeOf(state.foe);
  const target = activeOf(state.player);
  if (state.result !== 'ongoing' || user.hp <= 0 || target.hp <= 0) return;
  if (!canAct(ctx.rng, user, state)) return;
  const idx = aiChooseMove(state, ctx);
  const mv = user.moves[idx];
  if (!mv) return;
  useMove(state, user, target, mv.id, ctx);
  if (target.hp <= 0) handleFaint(state, target, state.foe, ctx, events);
  if (user.hp <= 0) handleFaint(state, user, state.player, ctx, events);
}

function handleFaint(
  state: BattleState, fainted: Battler, winnersSide: BattleSide, ctx: BattleContext, events: string[],
): void {
  fainted.hp = 0;
  fainted.inst.hp = 0;
  fainted.inst.status = null;
  const isPlayerFaint = fainted === activeOf(state.player);
  if (!isPlayerFaint) {
    // player's side scored the KO — reward exp to participants
    const expEvents = gainExp(state, activeOf(state.player), fainted, ctx);
    events.push(...expEvents);
    state.log.push(...expEvents);
  }
  void winnersSide;

  if (isPlayerFaint) {
    const next = firstHealthy(state.player);
    if (next === -1) {
      state.result = 'lose';
      log(state, 'You are out of usable creatures!');
    } else {
      state.awaitingSwitch = true;
      log(state, 'Choose your next creature.');
    }
  } else {
    const next = firstHealthy(state.foe);
    if (next === -1) {
      state.result = 'win';
      log(state, 'The foe was defeated!');
      if (state.rewards) {
        log(state, `Earned ${state.rewards.coins} coins and ${state.rewards.exp} EXP.`);
      }
    } else {
      state.foe.active = next;
      const nb = activeOf(state.foe);
      log(state, `The foe sent out ${name(nb)}!`);
      for (const h of abilityHooks(nb.ability, 'switchIn')) {
        if (h.op === 'statBoost') {
          const stat = hookStr(h, 'stat', 'atk') as StatKey;
          nb.stages[stat] = clampStage((nb.stages[stat] ?? 0) + hookParam(h, 'stages', 1));
        }
      }
    }
  }
}

function finishTurn(state: BattleState, ctx: BattleContext, events: string[]): void {
  if (state.result !== 'ongoing') return;
  for (const side of [state.player, state.foe]) {
    const b = activeOf(side);
    if (b.hp > 0) endOfTurnStatus(state, b, ctx);
    b.protectedTurn = false;
    if (b.hp <= 0) handleFaint(state, b, side === state.player ? state.foe : state.player, ctx, events);
  }
  if (state.result === 'ongoing') state.turn += 1;
}

/* ------------------------------------------------------- evolution */

export interface EvolutionContext {
  biome?: string;
  weather?: WeatherId;
}

export function checkEvolution(
  evolutionFrom: Map<string, EvolutionDef>, inst: CreatureInstance, evoCtx: EvolutionContext,
): EvolutionDef | null {
  const def = evolutionFrom.get(inst.speciesId);
  if (!def) return null;
  const m = def.method;
  switch (m.kind) {
    case 'level': return inst.level >= m.level ? def : null;
    case 'friendship': return inst.friendship >= m.atLeast ? def : null;
    case 'weather': return evoCtx.weather === m.weather ? def : null;
    case 'location': return evoCtx.biome === m.biome ? def : null;
    case 'move': return inst.moves.some((mv) => mv.id === m.move) ? def : null;
    case 'item': return null; // consumed explicitly via applyEvolutionItem
    case 'trade': return null;
  }
}

export function applyEvolution(inst: CreatureInstance, def: EvolutionDef): void {
  inst.speciesId = def.to;
  inst.friendship = Math.min(255, inst.friendship + 5);
}

export function applyEvolutionItem(
  evolutionFrom: Map<string, EvolutionDef>, inst: CreatureInstance, itemId: string,
): EvolutionDef | null {
  const def = evolutionFrom.get(inst.speciesId);
  if (!def || def.method.kind !== 'item' || def.method.item !== itemId) return null;
  applyEvolution(inst, def);
  return def;
}

/** Exp reward for winning a scripted battle (applied by game layer). */
export function grantBattleExp(state: BattleState, ctx: BattleContext): string[] {
  const events: string[] = [];
  if (state.result !== 'win' || !state.rewards) return events;
  const winner = activeOf(state.player);
  applyExp(winner, state.rewards.exp, ctx, events);
  return events;
}
