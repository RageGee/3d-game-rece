/**
 * Species factory — turns the 90 clades into ~1,750 species across ~650
 * evolution lines. Guarantees (enforced by tests):
 *   - unique names (franchise-guarded), unique ids, unique dex numbers
 *   - structurally distinct silhouettes (plan + features + patterning tuple)
 *   - legal evolution chains (no cycles, valid items/biomes/moves)
 *   - learnsets built from real move slots, abilities from real ability ids
 *   - habitat + rarity + role + traversal fields for every species
 */
import type {
  AbilityDef, BaseStats, CombatRole, DayPhase, EvolutionDef, LevelMove,
  SpeciesDef, Temperament, TraversalKind, TypeId, WeatherId, BiomeDef,
} from '../../../src/content/schema.ts';
import { CLADES, PHONETICS, type Clade, type BodyPlan } from './clades.ts';
import { makeLineNames } from '../lib/creatureNames.ts';
import { Gen, subSeed, MASTER_SEED, IdPool, slugify, clamp } from '../lib/util.ts';
import { hexToHsl, hslToHex, shiftHsl } from '../lib/color.ts';
import type { TypeSystem } from '../../../src/content/schema.ts';
import type { MoveBundle } from './moves.ts';

const REGULAR_TARGET = 1680;
const SINGLES_PER_LEGEND_CLADE = 5;

/* ------------------------------------------------------------- tuning */

const ROLE_PROFILE: Record<CombatRole, [number, number, number, number, number, number]> = {
  striker:   [0.95, 1.35, 0.85, 0.9, 0.85, 1.3],
  tank:      [1.3, 0.9, 1.35, 0.75, 1.2, 0.7],
  bruiser:   [1.1, 1.25, 1.05, 0.8, 0.9, 1.0],
  support:   [1.1, 0.7, 1.0, 1.2, 1.2, 0.9],
  sweeper:   [0.9, 0.8, 0.85, 1.4, 0.9, 1.25],
  wall:      [1.35, 0.7, 1.3, 0.9, 1.3, 0.65],
  trickster: [1.0, 1.0, 0.9, 1.1, 0.9, 1.25],
  sniper:    [0.9, 1.1, 0.8, 1.3, 0.8, 1.25],
  guardian:  [1.25, 0.95, 1.25, 0.9, 1.25, 0.75],
  harbinger: [1.0, 1.15, 0.95, 1.15, 0.95, 1.1],
};

const PHYS_ROLES = new Set<CombatRole>(['striker', 'bruiser', 'tank', 'wall', 'guardian']);

const STONE_FOR: Partial<Record<TypeId, string>> = {
  ember: 'it_stone_kindling', tidal: 'it_stone_tide', verdant: 'it_stone_grove',
  gale: 'it_stone_gale', frost: 'it_stone_rime', alloy: 'it_stone_iron',
  lumen: 'it_stone_prism', mystic: 'it_stone_prism',
  umbral: 'it_stone_night', wisp: 'it_stone_night', psyche: 'it_stone_night',
};

const WEATHER_FOR: Partial<Record<TypeId, WeatherId>> = {
  ember: 'sun', tidal: 'rain', frost: 'hail', stone: 'sand',
};

const SIGNATURE_FOR: Partial<Record<TypeId, string>> = {
  mystic: 'mv_sig_unthread', drake: 'mv_sig_loomshatter', gale: 'mv_sig_threadstorm',
  lumen: 'mv_sig_firstlight', verdant: 'mv_sig_deeproot', tidal: 'mv_sig_tidegrave',
  ember: 'mv_sig_emberkiss', volt: 'mv_sig_thunderhead', frost: 'mv_sig_frostwake',
  umbral: 'mv_sig_nightparade', alloy: 'mv_sig_ironpsalm', psyche: 'mv_sig_mindlance',
  toxin: 'mv_sig_venomhymn', brawl: 'mv_sig_brawlquake', chitin: 'mv_sig_starcarapace',
  wisp: 'mv_sig_riftcall',
};

const PLAN_DEFAULTS: Record<BodyPlan, string[]> = {
  quadruped: ['ears'], feline: ['ears', 'claws'], biped: ['claws'],
  serpent: ['tailBlade'], avian: ['wings', 'plume'], blob: ['eyesBig'],
  insectoid: ['antennae'], aquatic: ['fin'], draconic: ['wings', 'spikes'],
  plant: ['frill'], spectral: ['lantern'], armored: ['shell'],
  crustacean: ['claws'], golem: ['mask'],
};

const PLAN_SIZE: Record<BodyPlan, { h: number; w: number }> = {
  quadruped: { h: 1.3, w: 3.0 }, feline: { h: 1.1, w: 2.2 }, biped: { h: 1.4, w: 2.8 },
  serpent: { h: 0.5, w: 1.4 }, avian: { h: 0.6, w: 1.1 }, blob: { h: 0.7, w: 1.6 },
  insectoid: { h: 0.5, w: 0.9 }, aquatic: { h: 1.0, w: 3.5 }, draconic: { h: 1.6, w: 5.0 },
  plant: { h: 0.9, w: 1.8 }, spectral: { h: 1.0, w: 0.4 }, armored: { h: 1.0, w: 3.2 },
  crustacean: { h: 0.6, w: 2.0 }, golem: { h: 2.0, w: 8.0 },
};

const TEMPER_LINES: Record<Temperament, string> = {
  docile: 'It is docile with patient hands and slow to bear a grudge.',
  skittish: 'It startles at loud thoughts and flees before most arguments.',
  territorial: 'It marks its ground with scratches no weaver pretends not to see.',
  curious: 'It investigates everything twice, especially what it should not.',
  fierce: 'It does not bluff, and it rarely needs to.',
  playful: 'It turns every serious moment into a game it intends to win.',
  stoic: 'It watches weather and travellers with the same flat patience.',
  mischievous: 'It hides tools, moves signs, and denies everything.',
};

const TEMPERAMENTS: Temperament[] = ['docile', 'skittish', 'territorial', 'curious', 'fierce', 'playful', 'stoic', 'mischievous'];

const ROLE_ABILITY: Record<CombatRole, string[]> = {
  striker: ['keeneye', 'swiftstep', 'emberwake', 'heavystrike'],
  tank: ['thickhide', 'veilcoat', 'ironstance', 'steadfast'],
  bruiser: ['heavystrike', 'dread_roar', 'ambush', 'mourningcry'],
  support: ['regrowth', 'fleetfoot', 'packmind', 'tidecall'],
  sweeper: ['hexfocus', 'swiftstep', 'keeneye', 'deepbreath'],
  wall: ['veilcoat', 'thickhide', 'steadfast', 'mending'],
  trickster: ['fleetfoot', 'keeneye', 'stickyweb', 'wanderlust'],
  sniper: ['keeneye', 'hexfocus', 'swiftstep', 'docile_spirit'],
  guardian: ['ironstance', 'steadfast', 'thickhide', 'regrowth'],
  harbinger: ['hexfocus', 'emberwake', 'mourningcry', 'chillwind'],
};

const STAGE_BST = [300, 410, 520];

/** Global silhouette vocabulary — used when a clade's own features are exhausted. */
const GLOBAL_VOCAB = [
  'ears', 'tailBlade', 'mane', 'spikes', 'fin', 'whiskers', 'shell', 'claws',
  'frill', 'horns', 'plume', 'tentacles', 'lantern', 'bulb', 'eyesBig', 'eyesGlow',
  'bloom', 'mask', 'orb', 'tusks', 'wings', 'crest', 'antennae', 'bladeArms', 'spout', 'leafEars',
];

/* ------------------------------------------------------------ helpers */

function makeStats(g: Gen, role: CombatRole, bst: number): BaseStats {
  const profile = ROLE_PROFILE[role];
  const sum = profile.reduce((a, b) => a + b, 0);
  const raw = profile.map((mult, i) => {
    const jitter = 0.92 + g.float() * 0.16;
    return (bst * (mult / sum)) * jitter;
  });
  const stats: BaseStats = {
    hp: Math.max(25, Math.round(raw[0])),
    atk: Math.max(22, Math.round(raw[1])),
    def: Math.max(22, Math.round(raw[2])),
    spatk: Math.max(22, Math.round(raw[3])),
    spdef: Math.max(22, Math.round(raw[4])),
    spd: Math.max(22, Math.round(raw[5])),
  };
  return stats;
}

function buildLearnset(
  g: Gen,
  type: TypeId,
  secondary: TypeId | undefined,
  role: CombatRole,
  stageIdx: number,          // 0,1,2 or 3 for singles
  slots: Record<string, string>,
  secondarySlots: Record<string, string> | undefined,
  slotMap: Map<TypeId, Record<string, string>>,
): LevelMove[] {
  const out: LevelMove[] = [];
  const seen = new Set<string>();
  const phys = PHYS_ROLES.has(role);
  const push = (level: number, moveId: string | undefined): void => {
    if (!moveId || seen.has(moveId)) return;
    seen.add(moveId);
    out.push({ level, move: moveId });
  };
  const pick = (...ids: (string | undefined)[]): string | undefined => ids.find((x) => x);

  const mid = phys ? pick(slots.mid_p, slots.mid_s) : pick(slots.mid_s, slots.mid_p);
  const strong = phys ? pick(slots.strong_p, slots.strong_s) : pick(slots.strong_s, slots.strong_p);
  const strongOther = phys ? pick(slots.strong_s, slots.strong_p) : pick(slots.strong_p, slots.strong_s);
  const utility = Object.entries(slots)
    .filter(([k]) => !['basic_p', 'basic_s', 'mid_p', 'mid_s', 'strong_p', 'strong_s',
      'priority', 'multihit', 'drain', 'flinch', 'highcrit', 'boost', 'drop',
      'status_dmg', 'status_only', 'recoil', 'protect'].includes(k))
    .map(([, v]) => v);

  // coverage: secondary type's mid, or another type's mid
  let coverage: string | undefined;
  if (secondary && secondarySlots) {
    coverage = phys ? pick(secondarySlots.mid_p, secondarySlots.mid_s) : pick(secondarySlots.mid_s, secondarySlots.mid_p);
  } else {
    const others = [...slotMap.keys()].filter((t) => t !== type);
    if (others.length > 0) {
      const covType = others[g.int(0, others.length - 1)];
      const covSlots = slotMap.get(covType) ?? {};
      coverage = phys ? pick(covSlots.mid_p, covSlots.mid_s) : pick(covSlots.mid_s, covSlots.mid_p);
    }
  }

  if (stageIdx === 0) {
    push(1, slots.basic_p);
    push(phys ? 4 : 1, slots.basic_s);
    push(5, slots.priority);
    push(8, pick(slots.status_only, slots.drop, slots.protect, slots.recoil));
    push(12, mid);
    push(16, pick(slots.flinch, slots.highcrit, slots.multihit, slots.recoil));
  } else if (stageIdx === 1) {
    push(1, slots.basic_p);
    push(1, mid);
    push(6, slots.priority);
    push(10, pick(slots.drop, slots.status_only, slots.status_dmg));
    push(14, pick(slots.multihit, slots.highcrit, slots.flinch));
    push(18, phys ? pick(slots.mid_s, slots.drain) : pick(slots.mid_p, slots.drain));
    push(22, pick(slots.drain, slots.flinch, slots.highcrit));
    push(26, slots.boost);
    push(30, strong);
    push(34, pick(utility[0], slots.protect, slots.flinch));
  } else {
    push(1, phys ? slots.mid_p : slots.mid_s);
    push(1, phys ? slots.mid_s : slots.mid_p);
    push(5, slots.priority);
    push(10, pick(slots.multihit, slots.highcrit, slots.flinch));
    push(15, pick(slots.drop, slots.status_only, slots.status_dmg));
    push(20, strong);
    push(25, pick(slots.drain, slots.flinch, slots.recoil));
    push(30, slots.boost);
    push(35, strongOther);
    push(40, pick(utility[1], utility[0], slots.protect, slots.heal));
    push(45, coverage);
    if (stageIdx >= 3) push(48, pick(signatureMove(type), strongOther));
    push(52, pick(utility[0], slots.flinch, slots.highcrit));
    push(56, pick(strong, strongOther));
  }

  // guarantee a legal, non-empty set
  if (out.length < 4) {
    push(1, slots.basic_p);
    push(6, slots.priority);
    push(12, mid);
    push(20, strong);
  }
  out.sort((a, b) => a.level - b.level || a.move.localeCompare(b.move));
  return out;
}

function signatureMove(type: TypeId): string | undefined {
  return SIGNATURE_FOR[type];
}

function traversalFor(g: Gen, plan: BodyPlan, clade: Clade): TraversalKind[] {
  const out = new Set<TraversalKind>();
  if (plan === 'avian') { out.add('fly'); out.add('glide'); }
  if (plan === 'aquatic') out.add('swim');
  if (plan === 'spectral') out.add('lantern');
  if (plan === 'golem' || plan === 'armored') out.add('smash');
  if (plan === 'crustacean' && g.chance(0.5)) out.add('smash');
  if (plan === 'plant' || plan === 'insectoid') out.add('cut');
  if (plan === 'quadruped' || plan === 'feline') {
    if (g.chance(0.7)) out.add('ride');
  }
  if (plan === 'biped' && g.chance(0.35)) out.add('ride');
  if (plan === 'draconic') { if (g.chance(0.55)) out.add('fly'); if (g.chance(0.5)) out.add('ride'); }
  if (plan === 'serpent' && g.chance(0.3)) out.add('dig');
  if (clade.rarityBias === 'rare' && out.size === 0) out.add('ride');
  return [...out];
}

function paletteFor(g: Gen, typeColors: Map<TypeId, string>, primary: TypeId, secondary?: TypeId): string[] {
  const p = hexToHsl(typeColors.get(primary) ?? '#888888');
  const prim = shiftHsl(p, g.int(-14, 14), g.int(-8, 6), g.int(-10, 8));
  const secH = secondary
    ? hexToHsl(typeColors.get(secondary) ?? '#888888')
    : { h: (p.h + 140 + g.int(-20, 20)) % 360, s: p.s, l: p.l };
  const sec = shiftHsl(secH, g.int(-8, 8), g.int(-6, 8), g.int(-6, 14));
  const accent = { h: (prim.h + g.int(24, 60)) % 360, s: clamp(prim.s + 12, 25, 90), l: clamp(prim.l + 22, 45, 82) };
  const eyes = ['#ffffff', '#16161d', '#ffd76a', '#7fe0c3', '#e86a5a'];
  return [
    hslToHex(prim),
    hslToHex(sec),
    hslToHex(accent),
    eyes[g.int(0, eyes.length - 1)],
  ];
}

/* ------------------------------------------------------------- build */

export interface SpeciesBundle {
  species: SpeciesDef[];
  evolutions: EvolutionDef[];
}

export function buildSpecies(
  seed: number = MASTER_SEED,
  moves: MoveBundle,
  abilities: AbilityDef[],
  biomes: BiomeDef[],
  types: TypeSystem,
): SpeciesBundle {
  const typeColors = new Map<TypeId, string>(types.defs.map((t) => [t.id, t.color]));
  const allTypes = types.defs.map((t) => t.id);
  const species: SpeciesDef[] = [];
  const evolutions: EvolutionDef[] = [];
  const usedNames = new Set<string>();
  const usedIds = new IdPool();
  const usedMorph = new Set<string>();
  const addKeyById = new Map<string, string>();

  const abIndex = (() => {
    const byType = new Map<TypeId, string[]>();
    const hidden: string[] = [];
    for (const a of abilities) {
      if (a.hidden) hidden.push(a.id);
      const m = /^ab_(?:skin|guard|surge)_([a-z]+)$/.exec(a.id);
      if (m) {
        const t = m[1] as TypeId;
        const arr = byType.get(t) ?? [];
        arr.push(a.id);
        byType.set(t, arr);
      }
    }
    return { byType, hidden };
  })();

  const biomeName = new Map(biomes.map((b) => [b.id, b.name]));
  const biomeWeather = new Map(biomes.map((b) => [b.id, b.weather]));

  /* ---- decide the line plan (round-robin across regular clades) ---- */
  const regularClades = CLADES.filter((c) => c.stageTypical !== 1);
  const legendClades = CLADES.filter((c) => c.stageTypical === 1);

  interface LineSpec { clade: Clade; stages: number }
  const linePlan: LineSpec[] = [];
  let planned = 0;
  let cycle = 0;
  while (planned < REGULAR_TARGET) {
    const clade = regularClades[cycle % regularClades.length];
    const jitterRoll = (cycle * 7 + regularClades.indexOf(clade)) % 10;
    let stages = clade.stageTypical;
    if (jitterRoll === 3 && stages === 3) stages = 2;
    if (jitterRoll === 7 && stages === 2) stages = 3;
    linePlan.push({ clade, stages });
    planned += stages;
    cycle++;
    if (cycle > 4000) break;
  }

  const biomeIds = new Set(biomes.map((b) => b.id));

  const makeSpecies = (
    clade: Clade, names: string[], stageIdx: number, dex: number,
    lineSeed: number, prevId: string | null,
  ): SpeciesDef => {
    const g = new Gen(subSeed(lineSeed, `stage${stageIdx}`));
    const name = names[stageIdx];
    const id = usedIds.claim(`sp_${slugify(name)}`);

    // types — secondary may appear from stage 2
    const types: TypeId[] = [clade.type];
    if (clade.secondary && (stageIdx >= 1 || g.chance(0.35))) types.push(clade.secondary);
    if (types.length === 1 && stageIdx === 2 && clade.secondary === undefined && g.chance(0.3)) {
      // late bloom: gain a thematic secondary from a fixed pairing
      const pairs: Partial<Record<TypeId, TypeId>> = {
        ember: 'stone', tidal: 'gale', verdant: 'mystic', stone: 'beast', gale: 'drake',
        frost: 'wisp', volt: 'alloy', umbral: 'wisp', lumen: 'mystic', toxin: 'chitin',
        alloy: 'drake', wisp: 'umbral', psyche: 'mystic', brawl: 'beast', drake: 'umbral',
        beast: 'brawl', chitin: 'verdant', mystic: 'lumen',
      };
      const add = pairs[clade.type];
      if (add && !types.includes(add)) types.push(add);
    }

    // morphology (structurally unique across the whole bestiary)
    let plan = clade.plans[g.int(0, clade.plans.length - 1)];
    let features: string[] = [];
    let patterning = clade.patterning[g.int(0, clade.patterning.length - 1)];
    let morphKey = '';
    for (let attempt = 0; attempt < 80; attempt++) {
      if (attempt > 0) {
        plan = clade.plans[g.int(0, clade.plans.length - 1)];
        patterning = clade.patterning[g.int(0, clade.patterning.length - 1)];
      }
      const local = [...new Set([...PLAN_DEFAULTS[plan], ...clade.features])];
      // when the clade-local vocabulary is exhausted, widen with the global
      // art vocabulary so every silhouette stays structurally distinct
      const pool = attempt < 40 ? local : [...new Set([...local, ...GLOBAL_VOCAB])];
      const count = clamp(1 + g.int(0, attempt < 40 ? 3 : 4), 1, Math.min(pool.length, 6));
      features = g.sample(pool, count);
      morphKey = `${plan}|${[...features].sort().join(',')}|${patterning}`;
      if (!usedMorph.has(morphKey)) break;
      morphKey = '';
    }
    if (!morphKey) {
      throw new Error(`morph space exhausted for ${name} (clade ${clade.key})`);
    }
    usedMorph.add(morphKey);
    addKeyById.set(id, morphKey);

    // stats
    const bstBase = clade.stageTypical === 1 ? 590 : STAGE_BST[Math.min(stageIdx, 2)];
    const bst = bstBase + g.int(-18, 18);
    const role = clade.roles[g.int(0, clade.roles.length - 1)];
    const baseStats = makeStats(g, role, bst);

    // abilities
    const typeAbs = abIndex.byType.get(clade.type) ?? [];
    const skinSurge = typeAbs.filter((a) => a.startsWith('ab_skin_') || a.startsWith('ab_surge_'));
    const rolePool = ROLE_ABILITY[role].filter((a) => abilities.some((x) => x.id === a));
    const common: string[] = [];
    if (skinSurge.length) common.push(skinSurge[g.int(0, skinSurge.length - 1)]);
    const second = rolePool[g.int(0, rolePool.length - 1)];
    if (second && !common.includes(second)) common.push(second);
    if (common.length === 0) common.push('ab_keeneye');
    const guard = typeAbs.find((a) => a.startsWith('ab_guard_'));
    const hidden = guard ?? abIndex.hidden[g.int(0, abIndex.hidden.length - 1)];

    // learnset — singles (legendaries) use the full final-stage kit
    const learnStage = clade.stageTypical === 1 ? 3 : stageIdx;
    const slots = moves.slotMap.get(clade.type) ?? {};
    const secSlots = types[1] ? moves.slotMap.get(types[1]) : undefined;
    const levelMoves = buildLearnset(g, clade.type, types[1], role, learnStage, slots, secSlots, moves.slotMap);
    const tutorPool = moves.byType.get(clade.type) ?? [];
    const tutorMoves: string[] = [];
    for (let i = 0; i < tutorPool.length && tutorMoves.length < 3; i++) {
      const mv = tutorPool[(g.int(0, tutorPool.length - 1))];
      if (!levelMoves.some((lm) => lm.move === mv) && !tutorMoves.includes(mv)) tutorMoves.push(mv);
    }

    // habitats & conditions
    const habitatPool = clade.habitats.filter((h) => biomeIds.has(h));
    const habitatCount = clamp(1 + g.int(0, 2), 1, habitatPool.length);
    const habitats = [...new Set(g.sample(habitatPool, habitatCount))];

    let activeTime: DayPhase[] | 'any' = 'any';
    if (habitats.includes('nightwood') && g.chance(0.55)) activeTime = ['night'];
    else if (g.chance(0.22)) activeTime = g.chance(0.5) ? ['day'] : ['dawn', 'dusk'];

    let weather: WeatherId[] | 'any' = 'any';
    if (g.chance(0.4)) {
      const set = new Set<WeatherId>();
      for (const h of habitats) for (const w of biomeWeather.get(h) ?? []) set.add(w);
      if (set.size > 0) weather = [...set];
    }

    const rarity = clade.stageTypical === 1
      ? 'legendary'
      : clade.rarityBias === 'epic' && stageIdx === 2 ? 'epic'
      : clade.rarityBias === 'rare' && stageIdx >= 1 ? 'rare'
      : stageIdx === 2 ? (g.chance(0.35) ? 'rare' : 'uncommon')
      : stageIdx === 1 ? (g.chance(0.3) ? 'uncommon' : 'common')
      : 'common';

    const temperament = TEMPERAMENTS[g.int(0, TEMPERAMENTS.length - 1)];

    // art
    const effStage = clade.stageTypical === 1 ? 2 : stageIdx;
    const scaleMid = (clade.scale[0] + clade.scale[1]) / 2;
    const scaleRange = clade.scale[1] - clade.scale[0];
    const stageScale = [0.72, 0.86, 1.0][Math.min(effStage, 2)];
    const artScale = clamp(
      (clade.scale[0] + g.float() * scaleRange * 0.6 + scaleMid * 0.0) * stageScale,
      0.5, 2.0,
    );
    const art = {
      plan,
      seed: (subSeed(lineSeed, name) ^ (stageIdx * 2654435761)) >>> 0,
      palette: paletteFor(g, typeColors, clade.type, clade.secondary),
      scale: Math.round(artScale * 100) / 100,
      features,
      patterning,
      shading: (['flat', 'soft', 'hard'] as const)[g.int(0, 2)],
    };

    // flags & traversal
    const traversal = traversalFor(g, plan, clade);
    const flags: SpeciesDef['flags'] = {};
    if (clade.stageTypical === 1) {
      flags.legendary = true;
      if (clade.key.startsWith('legend_firstloom') || clade.key.startsWith('legend_fray')) flags.mythical = true;
    }
    if (plan === 'aquatic') flags.aquatic = true;
    if (Array.isArray(activeTime) && activeTime.length === 1 && activeTime[0] === 'night') flags.nocturnal = true;

    // lore
    const habName = biomeName.get(habitats[0]) ?? 'the wilds';
    const stageLine = clade.stageTypical === 1
      ? 'Legends place it here before the Loom was ever threaded.'
      : stageIdx === 0 ? 'Juveniles travel in curious pairs and forget to eat.'
      : stageIdx === 1 ? 'Adolescents roam wider each season and pick fights they remember.'
      : 'Fully grown, it carries its reputation like weather.';
    const lore = `In ${habName}, it ${clade.loreSeed}. ${TEMPER_LINES[temperament]} ${stageLine}`;

    // dimensions
    const size = PLAN_SIZE[plan];
    const heightM = Math.round(size.h * art.scale * 10) / 10;
    const weightKg = Math.max(0.4, Math.round(size.w * Math.pow(art.scale, 3) * stageScale * 12 * 10) / 10);

    const def: SpeciesDef = {
      id, dex, name,
      genus: `${types[0].charAt(0).toUpperCase() + types[0].slice(1)} ${clade.genusNouns[Math.min(stageIdx, clade.genusNouns.length - 1)]}`,
      types,
      baseStats,
      abilities: { common, hidden },
      growth: clade.stageTypical === 1
        ? g.weighted(['slow', 'erratic', 'fluctuating'], [4, 2, 2])
        : g.weighted(['fast', 'mediumFast', 'mediumSlow', 'slow', 'erratic', 'fluctuating'], [2, 6, 4, 2, 1, 1]),
      catchRate: clade.stageTypical === 1 ? g.int(3, 10)
        : stageIdx === 0 ? g.int(175, 235) - (rarity === 'uncommon' ? 40 : 0)
        : stageIdx === 1 ? g.int(95, 145)
        : g.int(45, 90) - (rarity === 'rare' ? 15 : 0),
      baseExp: clamp(50 + stageIdx * 30 + Math.round(bst / 7) + g.int(-5, 5), 40, 220),
      levelMoves,
      tutorMoves: [...new Set(tutorMoves)],
      habitats,
      activeTime,
      weather,
      rarity,
      temperament,
      role,
      traversal,
      art,
      lore,
      flags,
      heightM: Math.max(0.2, heightM),
      weightKg,
    };
    if (prevId) void prevId;
    return def;
  };

  /* ------------------------- generate lines ------------------------- */
  let dex = 1;
  const evolutionsFrom = new Map<string, EvolutionDef>(); // from → def

  const makeEvoMethod = (g: Gen, clade: Clade, stageIdx: number, slots: Record<string, string>): EvolutionDef['method'] => {
    const stone = STONE_FOR[clade.type];
    const roll = g.float();
    const baseLevel = stageIdx === 0 ? g.int(14, 18) : g.int(30, 36);
    if (roll < (stone ? 0.55 : 0.68)) return { kind: 'level', level: baseLevel };
    if (stone && roll < 0.70) return { kind: 'item', item: stone };
    if (roll < 0.80) return { kind: 'friendship', atLeast: 160 };
    const weather = WEATHER_FOR[clade.type];
    if (weather && roll < 0.86) return { kind: 'weather', weather };
    if (roll < 0.92) {
      const biomesOk = clade.habitats.filter((h) => biomeIds.has(h));
      return { kind: 'location', biome: biomesOk[g.int(0, biomesOk.length - 1)] };
    }
    const strong = slots.strong_p ?? slots.strong_s;
    if (strong) return { kind: 'move', move: strong };
    return { kind: 'level', level: baseLevel + 2 };
  };

  for (let li = 0; li < linePlan.length; li++) {
    const spec = linePlan[li];
    const clade = spec.clade;
    const g = new Gen(subSeed(subSeed(MASTER_SEED ^ seed, clade.key), `line_${li}`));
    const flavor = PHONETICS[clade.phonetic];
    const names = makeLineNames(g, flavor, spec.stages, usedNames);
    const lineSeed = subSeed(seed, `${clade.key}_${names[0]}`);
    let prev: string | null = null;
    for (let stage = 0; stage < spec.stages; stage++) {
      const def = makeSpecies(clade, names, stage, dex, lineSeed, prev);
      dex++;
      species.push(def);
      if (prev) {
        const eg = new Gen(subSeed(lineSeed, `evo${stage}`));
        const fromDef = species[species.length - 2];
        const slots = moves.slotMap.get(fromDef.types[0]) ?? {};
        evolutionsFrom.set(prev, {
          from: prev,
          to: def.id,
          method: makeEvoMethod(eg, clade, stage - 1, slots),
        });
      }
      prev = def.id;
    }
  }

  /* --------------------- legendary single-species -------------------- */
  for (const clade of legendClades) {
    for (let i = 0; i < SINGLES_PER_LEGEND_CLADE; i++) {
      const g = new Gen(subSeed(subSeed(seed, clade.key), `single${i}`));
      const names = makeLineNames(g, PHONETICS[clade.phonetic], 1, usedNames);
      const def = makeSpecies(clade, names, 0, dex, subSeed(seed, `${clade.key}_s${i}`), null);
      dex++;
      species.push(def);
    }
  }

  /* ---------------------------- forms ------------------------------- */
  const formCandidates = species.filter((s) => !s.flags.legendary && s.levelMoves.length >= 6);
  const FORM_CONDITIONS = [
    'Appears only in Oldweave Ruins under night skies.',
    'Surfaces during weave surges in its home biome.',
    'Found in the Frayed Expanse after the Loom is re-knit.',
    'A dawn-only variant seen at the First Loom.',
    'Appears when hail falls on the Stormcrag terraces.',
    'Spotted only during aurora threads above Gloamhollow.',
  ];
  let formsAdded = 0;
  for (let i = 0; i < formCandidates.length && formsAdded < 26; i += 67) {
    const s = formCandidates[i];
    const g = new Gen(subSeed(s.art.seed, 'form'));
    const altTypes = [...s.types].reverse() as TypeId[];
    if (altTypes.length === 1) {
      const extra: Partial<Record<TypeId, TypeId>> = {
        ember: 'frost', tidal: 'volt', verdant: 'mystic', stone: 'gale', gale: 'umbral',
        frost: 'ember', volt: 'toxin', umbral: 'lumen', lumen: 'umbral', toxin: 'verdant',
        alloy: 'ember', wisp: 'psyche', psyche: 'wisp', brawl: 'mystic', drake: 'frost',
        beast: 'brawl', chitin: 'toxin', mystic: 'drake',
      };
      const add = extra[s.types[0]];
      if (add) altTypes.push(add);
    }
    const altPalette = paletteFor(g, typeColors, altTypes[0], altTypes[1]);
    s.forms = [
      {
        id: `${s.id}_aether`,
        name: `${s.name} (Aether)`,
        types: altTypes.slice(0, 2),
        statMods: { spd: g.int(4, 12), spdef: g.int(-6, 8), atk: g.int(-6, 8) },
        art: { palette: altPalette, patterning: g.pick(['gradient', 'banded', 'spots']) },
        condition: FORM_CONDITIONS[formsAdded % FORM_CONDITIONS.length],
      },
    ];
    formsAdded++;
  }

  /* -------------------------- starters/fossils ---------------------- */
  // deterministic starter marking: the first stage-1 species of the three clades
  const markStarter = (cladeKey: string): void => {
    const clade = CLADES.find((c) => c.key === cladeKey);
    if (!clade) return;
    const candidate = species.find((s) =>
      !s.flags.legendary && s.genus.startsWith(clade.type.charAt(0).toUpperCase() + clade.type.slice(1)) &&
      s.lore.includes(clade.loreSeed));
    if (candidate) candidate.flags.starter = true;
  };
  markStarter('ember_cub');
  markStarter('verdant_sprout');
  markStarter('tidal_otter');

  const fossilClades = ['stone_scorpion', 'toxin_scorpion', 'chitin_scarab', 'alloy_crab', 'psyche_shell', 'gale_lizard'];
  for (const key of fossilClades) {
    const clade = CLADES.find((c) => c.key === key);
    if (!clade) continue;
    const candidate = species.find((s) => s.lore.includes(clade.loreSeed) && !s.flags.starter);
    if (candidate) candidate.flags.fossil = true;
  }

  for (const def of evolutionsFrom.values()) evolutions.push(def);

  // final integrity: every silhouette tuple must be unique across the bestiary
  {
    const seen = new Set<string>();
    for (const s of species) {
      const k = `${s.art.plan}|${[...s.art.features].sort().join(',')}|${s.art.patterning}`;
      if (seen.has(k)) throw new Error(`duplicate silhouette for ${s.name}: ${k}`);
      seen.add(k);
      if (addKeyById.get(s.id) !== k) throw new Error(`morph drift for ${s.name}`);
    }
  }

  return { species, evolutions };
}
