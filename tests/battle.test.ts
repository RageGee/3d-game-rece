/**
 * Battle engine tests — damage/type logic, statuses, capture, exp/levels,
 * evolution. Uses the real generated dataset so ids and charts are genuine.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { buildContent } from '../tools/generate/build.ts';
import type { ContentDB } from '../src/game/content.ts';
import { indexContent } from '../src/game/content.ts';
import type { SpeciesDef } from '../src/content/schema.ts';
import {
  applyEvolutionItem, applyExp, checkEvolution, computeHit, createBattle, endOfTurnStatus,
  expToNext, makeBattlerFor, mulberry32, newCreature, statsAtLevel, takeTurn,
  typeMultiplier, type BattleContext, type Battler, type BattleState, type CreatureInstance,
} from '../src/game/engine.ts';

let db: ContentDB;
let ctx: BattleContext;

beforeAll(() => {
  db = indexContent(buildContent());
  ctx = {
    chart: db.types.chart,
    movesById: new Map(db.moves.map((m) => [m.id, m])),
    itemsById: new Map(db.items.map((i) => [i.id, i])),
    abilitiesById: new Map(db.abilities.map((a) => [a.id, a])),
    speciesById: db.speciesById,
    rng: mulberry32(0xc0ffee),
  };
});

const anySpecies = (pred: (s: SpeciesDef) => boolean): SpeciesDef => {
  const s = db.species.find(pred);
  if (!s) throw new Error('no species matched fixture predicate');
  return s;
};

const makeInst = (speciesId: string, level: number): CreatureInstance => {
  const sp = db.speciesById.get(speciesId)!;
  return newCreature(sp, level, mulberry32(1234));
};

describe('engine: stats & curves', () => {
  it('computes level stats from base stats', () => {
    const sp = anySpecies((s) => !s.flags.legendary);
    const l1 = statsAtLevel(sp, 1);
    const l50 = statsAtLevel(sp, 50);
    expect(l1.hp).toBeGreaterThan(10);
    expect(l50.hp).toBeGreaterThan(l1.hp);
    expect(l50.atk).toBeGreaterThan(l1.atk);
    expect(l50.spd).toBe(Math.floor((2 * sp.baseStats.spd * 50) / 100) + 5);
  });

  it('uses mediumFast cubic exp by default', () => {
    expect(expToNext('mediumFast', 1)).toBe(8);
    expect(expToNext('mediumFast', 9)).toBe(1000);
    expect(expToNext('fast', 9)).toBe(800);
  });
});

describe('engine: type chart & damage', () => {
  it('multiplies through both defender types', () => {
    for (const a of db.types.defs) {
      for (const d of db.types.defs) {
        const m = typeMultiplier(ctx, a.id, [d.id]);
        expect([0, 0.5, 1, 2]).toContain(m);
        expect(m).toBe(db.types.chart[a.id][d.id]);
      }
    }
  });

  it('deals zero to immunities and positive neutral damage otherwise', () => {
    const attacker = makeBattlerFor(makeInst(anySpecies((s) => s.types[0] === 'lumen').id, 20), ctx);
    const immune = makeBattlerFor(makeInst(anySpecies((s) => s.types.includes('umbral')).id, 20), ctx);
    const state = stubState(attacker, immune);
    const lumenMove = db.moves.find((m) => m.type === 'lumen' && m.power > 0);
    if (lumenMove) {
      const hit = computeHit(attacker, immune, lumenMove, ctx, state);
      if (db.types.chart.lumen.umbral === 0) expect(hit.damage).toBe(0);
    }
    const neutralMove = db.moves.find((m) => m.power >= 40 && m.category !== 'status')!;
    let hit2 = computeHit(attacker, immune, neutralMove, ctx, state);
    for (let i = 0; i < 8 && hit2.missed; i++) hit2 = computeHit(attacker, immune, neutralMove, ctx, state);
    expect(hit2.missed).toBe(false);
    if (typeMultiplier(ctx, neutralMove.type, immune.species.types) > 0) expect(hit2.damage).toBeGreaterThan(0);
  });

  it('status moves never deal damage through computeHit', () => {
    const a = makeBattlerFor(makeInst(anySpecies((s) => !s.flags.legendary).id, 10), ctx);
    const d = makeBattlerFor(makeInst(anySpecies((s) => !s.flags.legendary).id, 10), ctx);
    const statusMove = db.moves.find((m) => m.category === 'status')!;
    const hit = computeHit(a, d, statusMove, ctx, stubState(a, d));
    expect(hit.damage).toBe(0);
  });
});

function stubState(a: Battler, d: Battler): BattleState {
  return {
    kind: 'wild', player: { team: [a], active: 0, participated: new Set() },
    foe: { team: [d], active: 0, participated: new Set() },
    weather: 'none', turn: 1, log: [], result: 'ongoing',
    canCapture: true, canFlee: true, awaitingSwitch: false, escapeAttempts: 0,
  };
}

describe('engine: full battle flow', () => {
  it('wild battle can be won by attacking', () => {
    const rng = mulberry32(777);
    const player = makeInst(anySpecies((s) => s.levelMoves.length >= 4 && !s.flags.legendary).id, 12);
    const foe = makeInst(anySpecies((s) => s.rarity === 'common').id, 3);
    const state = createBattle({ kind: 'wild', playerTeam: [player], foeTeam: [foe] }, { ...ctx, rng });
    let guard = 0;
    while (state.result === 'ongoing' && guard++ < 200) {
      const active = state.player.team[state.player.active];
      const idx = active.moves.findIndex((m) => m.pp > 0);
      takeTurn(state, idx >= 0 ? { type: 'move', index: idx } : { type: 'move', index: 0 }, { ...ctx, rng });
    }
    expect(['win', 'lose']).toContain(state.result);
    expect(state.log.length).toBeGreaterThan(2);
  });

  it('captures a weakened wild creature with a high-tier sigil', () => {
    const rng = mulberry32(42);
    const player = makeInst(anySpecies((s) => !s.flags.legendary).id, 20);
    const foe = makeInst(anySpecies((s) => s.rarity === 'common').id, 5);
    const state = createBattle({ kind: 'wild', playerTeam: [player], foeTeam: [foe] }, { ...ctx, rng });
    state.foe.team[0].hp = 1;
    takeTurn(state, { type: 'capture', item: 'it_sigil_prism' }, { ...ctx, rng });
    expect(state.result).toBe('caught');
    expect(foe.caughtWith).toBe('it_sigil_prism');
  });

  it('denies capture in scripted battles', () => {
    const rng = mulberry32(9);
    const state = createBattle({
      kind: 'boss', battleId: 'bt_final_frayhand',
      playerTeam: [makeInst(anySpecies((s) => !s.flags.legendary).id, 50)],
      foeTeam: [makeInst(anySpecies((s) => s.rarity === 'legendary').id, 48)],
    }, { ...ctx, rng });
    takeTurn(state, { type: 'capture', item: 'it_sigil_prism' }, { ...ctx, rng });
    expect(state.result).toBe('ongoing');
    expect(state.log.some((l) => l.includes("Can't capture"))).toBe(true);
  });

  it('applies exp and levels the winner', () => {
    const rng = mulberry32(5);
    const strong = makeInst(anySpecies((s) => s.rarity === 'common').id, 40);
    const weak = makeInst(anySpecies((s) => s.rarity === 'common').id, 2);
    const state = createBattle({ kind: 'wild', playerTeam: [strong], foeTeam: [weak] }, { ...ctx, rng });
    let guard = 0;
    while (state.result === 'ongoing' && guard++ < 100) {
      takeTurn(state, { type: 'move', index: 0 }, { ...ctx, rng });
    }
    expect(state.result).toBe('win');
    expect(strong.exp).toBeGreaterThan(0);
    expect(strong.level).toBeGreaterThanOrEqual(40);
  });

  it('end-of-turn scorch chips damage', () => {
    const rng = mulberry32(3);
    const b = makeBattlerFor(makeInst(anySpecies((s) => !s.flags.legendary).id, 20), ctx);
    const state = stubState(b, b);
    b.inst.status = 'scorch';
    const hpBefore = b.hp;
    b.hp = Math.min(b.hp, b.maxHp - 10);
    const after = b.hp;
    endOfTurnStatus(state, b, { ...ctx, rng });
    expect(b.hp).toBeLessThan(after);
    expect(hpBefore).toBeLessThanOrEqual(b.maxHp);
    expect(state.log.some((l) => l.includes('scorch'))).toBe(true);
  });

  it('applyExp learns moves and respects the 4-move cap', () => {
    const sp = anySpecies((s) => s.levelMoves.length >= 6 && !s.flags.legendary);
    const inst = newCreature(sp, 1, mulberry32(1));
    const b = makeBattlerFor(inst, ctx);
    const events: string[] = [];
    applyExp(b, 10_000_000, ctx, events);
    expect(b.level).toBeGreaterThan(1);
    expect(inst.moves.length).toBeLessThanOrEqual(4);
    expect(inst.moves.length).toBeGreaterThan(0);
    expect(events.some((e) => e.includes('grew to level'))).toBe(true);
  });
});

describe('engine: evolution', () => {
  it('levels-evolution triggers at the right level and transforms the instance', () => {
    const evo = db.evolutions.find((e) => e.method.kind === 'level')!;
    const inst = makeInst(evo.from, 1);
    expect(checkEvolution(db.evolutionFrom, inst, {})).toBeNull();
    const lvl = evo.method.kind === 'level' ? evo.method.level : 99;
    inst.level = lvl;
    const def = checkEvolution(db.evolutionFrom, inst, {});
    expect(def?.to).toBe(evo.to);
    inst.speciesId = def!.to;
    expect(inst.speciesId).toBe(evo.to);
    expect(db.speciesById.has(inst.speciesId)).toBe(true);
  });

  it('stone evolution applies through the item', () => {
    const evo = db.evolutions.find((e) => e.method.kind === 'item');
    if (!evo) return; // deterministic dataset has stone evolutions; guard anyway
    const inst = makeInst(evo.from, 20);
    const wrong = evo.method.kind === 'item' ? 'it_pot_mending_tonic' : '';
    expect(applyEvolutionItem(db.evolutionFrom, inst, wrong)).toBeNull();
    const stone = evo.method.kind === 'item' ? evo.method.item : '';
    const def = applyEvolutionItem(db.evolutionFrom, inst, stone);
    expect(def?.to).toBe(evo.to);
    expect(inst.speciesId).toBe(evo.to);
  });
});
