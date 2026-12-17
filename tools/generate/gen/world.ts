/**
 * World layout: nine settlements, roads, rift POIs, factions, world events
 * and the reserved story cast. Placement runs against the REAL biome map
 * (src/world/worldgen.ts) so what the generator chooses is what the game
 * renders — no mismatch between docs and tiles.
 */
import type {
  BuildingDef, FactionDef, PoiDef, StationKind, TownDef, WorldDef, WorldEventDef,
} from '../../../src/content/schema.ts';
import { WorldGen, OCEAN } from '../../../src/world/worldgen.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

export const WORLD_SIZE = 1024;

/* ------------------------------------------------------------ story cast */

export interface StoryCastSpec {
  id: string;
  name: string;
  profession: string;
  role: 'story' | 'warden' | 'factionLeader';
  town: string;
  faction: string;
  storyTag: string;
  personality: string[];
}

export const STORY_CAST: StoryCastSpec[] = [
  { id: 'ch_story_reeve', name: 'Hesper Ashford', profession: 'Loomreach Reeve', role: 'story', town: 'loomreach', faction: 'loomwardens', storyTag: 'main', personality: ['measured', 'kind', 'burdened'] },
  { id: 'ch_story_wren', name: 'Wren Ravenscar', profession: 'Rival Weaver', role: 'story', town: 'loomreach', faction: 'loomwardens', storyTag: 'rival', personality: ['competitive', 'wry', 'loyal'] },
  { id: 'ch_story_keeper', name: 'Ossian Stillpond', profession: 'Loomkeeper', role: 'story', town: 'loomreach', faction: 'loomwardens', storyTag: 'keeper', personality: ['ancient', 'cryptic', 'warm'] },
  { id: 'ch_story_captain', name: 'Hadwin Northwind', profession: 'Warden Captain', role: 'story', town: 'loomreach', faction: 'loomwardens', storyTag: 'trainer', personality: ['blunt', 'fair', 'disciplined'] },
  { id: 'ch_story_verdant', name: 'Eira Willowmere', profession: 'Verdant Warden', role: 'warden', town: 'thornhaven', faction: 'verdantConcord', storyTag: 'seal1', personality: ['patient', 'watchful', 'gentle'] },
  { id: 'ch_story_iron', name: 'Torin Ironwood', profession: 'Iron Warden', role: 'warden', town: 'emberfall', faction: 'ironSynod', storyTag: 'seal2', personality: ['stoic', 'blunt', 'proud'] },
  { id: 'ch_story_aether', name: 'Selene Quillhollow', profession: 'Aether Warden', role: 'warden', town: 'frostmere', faction: 'aetherCollegium', storyTag: 'seal3', personality: ['curious', 'elegant', 'impatient'] },
  { id: 'ch_story_frayhand', name: 'The Frayhand', profession: 'Unraveler', role: 'story', town: 'starfall', faction: 'unravelers', storyTag: 'villain', personality: ['serene', 'terrible', 'certain'] },
  { id: 'ch_story_harbor', name: 'Bran Saltmarsh', profession: 'Harbormaster', role: 'story', town: 'brackwater', faction: 'ironSynod', storyTag: 'merchant', personality: ['boisterous', 'shrewd', 'generous'] },
  { id: 'ch_story_guildmaster', name: 'Dara Amberly', profession: 'Caravan Guildmaster', role: 'story', town: 'giltmarch', faction: 'sandstriders', storyTag: 'merchant', personality: ['warm', 'shrewd', 'restless'] },
];

/* ------------------------------------------------------------------ towns */

interface TownSpec {
  id: string;
  name: string;
  biome: string;
  faction: string;
  tier: number;
  radius: number;
  description: string;
}

const TOWN_SPECS: TownSpec[] = [
  { id: 'loomreach', name: 'Loomreach', biome: 'meadow', faction: 'loomwardens', tier: 1, radius: 22, description: 'City of the Loom. Every Weaver begins and returns here.' },
  { id: 'thornhaven', name: 'Thornhaven', biome: 'forest', faction: 'verdantConcord', tier: 1, radius: 16, description: 'A stilted ranger town woven through the Whisperwood.' },
  { id: 'brackwater', name: 'Brackwater', biome: 'coast', faction: 'ironSynod', tier: 2, radius: 17, description: 'Salt, rope and iron. The continent\'s busy harbour.' },
  { id: 'murkfen', name: 'Murkfen', biome: 'marsh', faction: 'verdantConcord', tier: 2, radius: 13, description: 'Lanterns on poles, paths on planks, secrets in the peat.' },
  { id: 'giltmarch', name: 'Giltmarch', biome: 'desert', faction: 'sandstriders', tier: 2, radius: 16, description: 'Caravan city of glass, spice and patient bargaining.' },
  { id: 'craghold', name: 'Craghold', biome: 'highlands', faction: 'ironSynod', tier: 3, radius: 14, description: 'A mining hold hammered into the Stormcrag terraces.' },
  { id: 'emberfall', name: 'Emberfall', biome: 'volcanic', faction: 'ironSynod', tier: 3, radius: 15, description: 'Forges that have not gone cold in four hundred years.' },
  { id: 'frostmere', name: 'Frostmere', biome: 'snow', faction: 'aetherCollegium', tier: 3, radius: 15, description: 'The Collegium\'s northern observatory-town of ice-glass.' },
  { id: 'starfall', name: 'Starfall Outpost', biome: 'ruins', faction: 'aetherCollegium', tier: 4, radius: 13, description: 'Research camp among the ruins of a city that unraveled.' },
];

/* -------------------------------------------------------------------- POIs */

interface PoiSpec {
  id: string;
  name: string;
  kind: 'rift' | 'shrine' | 'landmark' | 'gate' | 'vault';
  biome: string;
  battle?: string;
  loot?: string;
  description: string;
}

const POI_SPECS: PoiSpec[] = [
  { id: 'rift_silkenmaw', name: 'Silken Maw', kind: 'rift', biome: 'forest', battle: 'bt_rift_silkenmaw', description: 'A breathing seam in the weave. Silk-hollow things pour out at dusk.' },
  { id: 'rift_drownedchapel', name: 'Drowned Chapel', kind: 'rift', biome: 'marsh', battle: 'bt_rift_drownedchapel', description: 'Bells ring beneath the water. Something answers them.' },
  { id: 'rift_glassvault', name: 'Glass Vault', kind: 'rift', biome: 'desert', battle: 'bt_rift_glassvault', description: 'A buried treasury of sand-scoured memory.' },
  { id: 'rift_embercrypt', name: 'Ember Crypt', kind: 'rift', biome: 'volcanic', battle: 'bt_rift_embercrypt', description: 'The old forges kept their dead warm.' },
  { id: 'rift_frostspire', name: 'Frost Spire', kind: 'rift', biome: 'snow', battle: 'bt_rift_frostspire', description: 'A needle of ice that hums with trapped starlight.' },
  { id: 'rift_gloamgate', name: 'Gloam Gate', kind: 'rift', biome: 'nightwood', battle: 'bt_rift_gloamgate', description: 'The wood\'s back door. It opens inward.' },
  { id: 'rift_starfallmaw', name: 'Starfall Maw', kind: 'rift', biome: 'ruins', battle: 'bt_rift_starfallmaw', description: 'Where the city\'s thought collapsed into a hole.' },
  { id: 'rift_frayhold', name: 'The Frayhold', kind: 'gate', biome: 'ruins', battle: 'bt_final_frayhand', description: 'The Unravelers\' sanctum. Three seals, one door. (Requires the Loom Seals.)' },
  { id: 'shrine_capture', name: 'Sigil Shrine', kind: 'shrine', biome: 'meadow', description: 'Weavers once bound their best catches here. Capture odds feel kinder nearby.' },
  { id: 'shrine_vigor', name: 'Vigor Shrine', kind: 'shrine', biome: 'highlands', description: 'A wind-carved stone that steadies the breath. Party HP is restored on touch.' },
  { id: 'shrine_insight', name: 'Insight Shrine', kind: 'shrine', biome: 'forest', description: 'Knowledge pools in its basin. Experience gains rise for a while.' },
  { id: 'shrine_ward', name: 'Ward Shrine', kind: 'shrine', biome: 'coast', description: 'Salt-glass wards against misfortune. Weather turns kinder.' },
  { id: 'landmark_firstloom', name: 'The First Loom', kind: 'landmark', biome: 'meadow', loot: 'lt_landmark_firstloom', description: 'Where the Loom was first threaded. Pilgrims leave bright knots.' },
  { id: 'landmark_sungate', name: 'Sunken Gate', kind: 'landmark', biome: 'desert', loot: 'lt_landmark_sungate', description: 'Half-buried arch that once measured the year in shadow.' },
  { id: 'landmark_titanskull', name: 'Titan\'s Cairn', kind: 'landmark', biome: 'highlands', loot: 'lt_landmark_titanskull', description: 'A cairn built around a skull the size of a cottage.' },
  { id: 'landmark_bellreef', name: 'Bell Reef', kind: 'landmark', biome: 'coast', loot: 'lt_landmark_bellreef', description: 'Bronze bells on ropes that ring the tide in and out.' },
  { id: 'landmark_mothcourt', name: 'Moth Court', kind: 'landmark', biome: 'nightwood', loot: 'lt_landmark_mothcourt', description: 'A clearing where pale moths judge anyone who enters.' },
  { id: 'vault_ochre', name: 'Ochre Cache', kind: 'vault', biome: 'desert', loot: 'lt_vault_ochre', description: 'A storm-buried supply cache, still sealed.' },
  { id: 'vault_rime', name: 'Rime Cache', kind: 'vault', biome: 'snow', loot: 'lt_vault_rime', description: 'Frozen crates of an expedition that never returned.' },
];

/* --------------------------------------------------------------- factions */

function buildFactions(): FactionDef[] {
  return [
    { id: 'loomwardens', name: 'Loomwardens', color: '#7fe0c3', hq: 'loomreach', leader: 'ch_story_reeve', description: 'Keepers of the Loom and of the Weavers who serve it.', ideals: ['Duty', 'Memory', 'Mending'] },
    { id: 'verdantConcord', name: 'Verdant Concord', color: '#7cc262', hq: 'thornhaven', leader: 'ch_story_verdant', description: 'Rangers and herders who read the land like a tapestry.', ideals: ['Stewardship', 'Balance', 'Patience'] },
    { id: 'ironSynod', name: 'Iron Synod', color: '#e25822', hq: 'emberfall', leader: 'ch_story_iron', description: 'Forgemasters, miners and harbour captains of practical faith.', ideals: ['Industry', 'Strength', 'Plain speech'] },
    { id: 'aetherCollegium', name: 'Aether Collegium', color: '#d16ba5', hq: 'frostmere', leader: 'ch_story_aether', description: 'Scholars who measure the weave and publish what it does.', ideals: ['Inquiry', 'Precision', 'Wonder'] },
    { id: 'sandstriders', name: 'Sandstriders', color: '#e9c93a', hq: 'giltmarch', leader: 'ch_story_guildmaster', description: 'Caravan guild — every road owes them a courtesy.', ideals: ['Commerce', 'Freedom', 'Fellowship'] },
    { id: 'unravelers', name: 'The Unravelers', color: '#5b4b8a', hq: 'starfall', leader: 'ch_story_frayhand', description: 'A cult that believes the Loom should never have been woven.', ideals: ['Silence', 'Release', 'The Final Unthreading'] },
  ];
}

/* ----------------------------------------------------------- world events */

function buildEvents(): WorldEventDef[] {
  return [
    { id: 'weave_surge', name: 'Weave Surge', description: 'Rare creatures thread closer to the surface.', weight: 3, effects: { encounterRarityBoost: { rarity: 'rare', mult: 3 } } },
    { id: 'aurora_thread', name: 'Aurora Thread', description: 'Mystic and wisp weaves brighten the night.', weight: 2, effects: { encounterRarityBoost: { rarity: 'epic', mult: 2.5 } } },
    { id: 'glowcap_bloom', name: 'Glowcap Bloom', description: 'Gathering yields surge where glowcaps open.', weight: 3, effects: { gatherBoost: { skill: 'foraging', mult: 2 } } },
    { id: 'iron_tide', name: 'Iron Tide', description: 'Ore seams sing — mining yields surge.', weight: 2, effects: { gatherBoost: { skill: 'mining', mult: 2 } } },
    { id: 'calm_weave', name: 'Calm Weave', description: 'The air settles; no wild weather all day.', weight: 3, effects: { weatherLock: 'none' } },
  ];
}

/* --------------------------------------------------------------- buildings */

const CRAFT_STATIONS: StationKind[] = ['forge', 'workbench', 'kitchen', 'alchemyTable', 'loom'];

function stationsForTier(tier: number): StationKind[] {
  const base: StationKind[] = ['heal', 'storage', 'questBoard', 'travel', 'workbench', 'kitchen'];
  if (tier >= 2) base.push('forge', 'alchemyTable');
  if (tier >= 3) base.push('loom');
  return base;
}

function buildingKindForStation(kind: StationKind): BuildingDef['kind'] {
  switch (kind) {
    case 'forge': return 'shop';
    case 'workbench': return 'shop';
    case 'alchemyTable': return 'shop';
    case 'loom': return 'shop';
    case 'kitchen': return 'cottage';
    case 'heal': return 'shrine';
    case 'storage': return 'hall';
    case 'questBoard': return 'hall';
    case 'travel': return 'tower';
    default: return 'house';
  }
}

function layoutTown(spec: TownSpec, g: Gen): { buildings: BuildingDef[]; stationSpots: { kind: StationKind; x: number; y: number }[] } {
  const stations = stationsForTier(spec.tier);
  const buildings: BuildingDef[] = [];
  const stationSpots: { kind: StationKind; x: number; y: number }[] = [];

  // Plaza stations on an inner ring.
  stations.forEach((kind, i) => {
    const a = (i / stations.length) * Math.PI * 2 + 0.35;
    const r = Math.min(4.6, spec.radius * 0.3);
    stationSpots.push({ kind, x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) });
  });

  // Craft stations get visible buildings just outside the plaza ring.
  const crafts = stations.filter((s) => CRAFT_STATIONS.includes(s));
  crafts.forEach((kind, i) => {
    const a = (i / Math.max(crafts.length, 1)) * Math.PI * 2 + 1.1;
    const r = Math.min(8, spec.radius * 0.45);
    buildings.push({
      x: Math.round(Math.cos(a) * r) - 2,
      y: Math.round(Math.sin(a) * r) - 2,
      w: 5, h: 4,
      kind: buildingKindForStation(kind),
      seed: g.int(1, 1_000_000),
      label: kind.charAt(0).toUpperCase() + kind.slice(1),
    });
  });

  // Houses around the outer ring.
  const houseCount = Math.round(spec.radius * 1.15);
  for (let i = 0; i < houseCount; i++) {
    const a = (i / houseCount) * Math.PI * 2 + g.float() * 0.22;
    const r = spec.radius * (0.6 + g.float() * 0.28);
    const w = g.int(3, 5);
    const h = g.int(3, 4);
    const x = Math.round(Math.cos(a) * r) - Math.floor(w / 2);
    const y = Math.round(Math.sin(a) * r) - Math.floor(h / 2);
    // keep inside town bounds & off the plaza
    if (Math.hypot(x + w / 2, y + h / 2) < 6.5) continue;
    if (Math.hypot(x + w / 2, y + h / 2) > spec.radius - 1) continue;
    const kind: BuildingDef['kind'] = g.weighted(
      ['house', 'cottage', 'house', 'stable', 'house'],
      [4, 3, 4, 1, 4],
    );
    buildings.push({ x, y, w, h, kind, seed: g.int(1, 1_000_000) });
  }

  return { buildings, stationSpots };
}

/* -------------------------------------------------------- placement search */

interface Placed { x: number; y: number }

function findSpot(
  gen: WorldGen,
  g: Gen,
  biome: string,
  constraints: { minTownDist: number; minPoiDist: number; towns: Placed[]; pois: Placed[]; capital?: Placed },
): Placed {
  // deterministic sample attempts
  for (let i = 0; i < 6000; i++) {
    const x = g.int(40, WORLD_SIZE - 40);
    const y = g.int(40, WORLD_SIZE - 40);
    if (gen.baseBiome(x, y) !== biome) continue;
    let ok = true;
    for (const t of constraints.towns) {
      if (Math.hypot(x - t.x, y - t.y) < constraints.minTownDist) { ok = false; break; }
    }
    if (!ok) continue;
    for (const p of constraints.pois) {
      if (Math.hypot(x - p.x, y - p.y) < constraints.minPoiDist) { ok = false; break; }
    }
    if (!ok) continue;
    if (constraints.capital && Math.hypot(x - constraints.capital.x, y - constraints.capital.y) > 560) continue;
    return { x, y };
  }
  // grid fallback
  for (let y = 40; y < WORLD_SIZE - 40; y += 7) {
    for (let x = 40; x < WORLD_SIZE - 40; x += 7) {
      if (gen.baseBiome(x, y) !== biome) continue;
      return { x, y };
    }
  }
  throw new Error(`No spot found for biome ${biome}`);
}

function nearCapitalSpot(
  gen: WorldGen, g: Gen, biome: string, capital: Placed, others: Placed[],
  minDist: number, maxDist: number, minOtherDist = 95,
): Placed {
  for (let i = 0; i < 8000; i++) {
    const a = g.float() * Math.PI * 2;
    const d = minDist + g.float() * (maxDist - minDist);
    const x = Math.round(capital.x + Math.cos(a) * d);
    const y = Math.round(capital.y + Math.sin(a) * d);
    if (x < 30 || y < 30 || x >= WORLD_SIZE - 30 || y >= WORLD_SIZE - 30) continue;
    if (gen.baseBiome(x, y) !== biome) continue;
    let ok = true;
    for (const o of others) {
      if (Math.hypot(x - o.x, y - o.y) < minOtherDist) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return findSpot(gen, g, biome, { minTownDist: minOtherDist, minPoiDist: 40, towns: others, pois: [] });
}

/* ------------------------------------------------------------------ build */

export interface WorldBundle {
  world: WorldDef;
  factions: FactionDef[];
  events: WorldEventDef[];
}

export function buildWorld(seed: number = MASTER_SEED): WorldBundle {
  const g = new Gen(subSeed(seed, 'world'));
  // Phase 1 — biome map without stamps (placement truth).
  const bare = new WorldGen(seed, WORLD_SIZE);

  // Capital: meadow nearest the map centre.
  let capital: Placed = { x: WORLD_SIZE >> 1, y: WORLD_SIZE >> 1 };
  outer: for (let r = 0; r < 400; r += 6) {
    for (let a = 0; a < 64; a++) {
      const ang = (a / 64) * Math.PI * 2;
      const x = Math.round(capital.x + Math.cos(ang) * r);
      const y = Math.round(capital.y + Math.sin(ang) * r);
      if (bare.baseBiome(x, y) === 'meadow') { capital = { x, y }; break outer; }
    }
  }

  const towns: Placed[] = [];
  const townDefs: TownDef[] = [];

  const placeNear = (spec: TownSpec, picker: () => Placed): Placed => {
    const spot = picker();
    towns.push(spot);
    const { buildings, stationSpots } = layoutTown(spec, g);
    townDefs.push({
      id: spec.id,
      name: spec.name,
      x: spot.x,
      y: spot.y,
      radius: spec.radius,
      biome: spec.biome,
      faction: spec.faction,
      stations: stationsForTier(spec.tier),
      stationSpots,
      buildings,
      description: spec.description,
      tier: spec.tier,
    });
    return spot;
  };

  const capSpec = TOWN_SPECS[0];
  placeNear(capSpec, () => capital);

  // Remaining towns: band distances from capital so the world opens outward.
  const bands: Record<string, { min: number; max: number }> = {
    thornhaven: { min: 70, max: 170 },
    brackwater: { min: 130, max: 300 },
    murkfen: { min: 150, max: 320 },
    giltmarch: { min: 170, max: 360 },
    craghold: { min: 200, max: 400 },
    emberfall: { min: 240, max: 440 },
    frostmere: { min: 260, max: 470 },
    starfall: { min: 300, max: 520 },
  };

  for (const spec of TOWN_SPECS.slice(1)) {
    const band = bands[spec.id] ?? { min: 120, max: 380 };
    const spot = nearCapitalSpot(bare, g, spec.biome, capital, towns, band.min, band.max);
    placeNear(spec, () => spot);
  }

  // Roads: nearest-neighbour spanning tree + one extra ring edge.
  const roads: { from: string; to: string }[] = [];
  const segs: { ax: number; ay: number; bx: number; by: number }[] = [];
  const connected = new Set<string>([townDefs[0].id]);
  const byId = new Map(townDefs.map((t) => [t.id, t]));
  while (connected.size < townDefs.length) {
    let best: { a: string; b: string; d: number } | null = null;
    for (const a of connected) {
      for (const t of townDefs) {
        if (connected.has(t.id)) continue;
        const A = byId.get(a)!;
        const d = Math.hypot(A.x - t.x, A.y - t.y);
        if (!best || d < best.d) best = { a, b: t.id, d };
      }
    }
    if (!best) break;
    connected.add(best.b);
    roads.push({ from: best.a, to: best.b });
    const A = byId.get(best.a)!;
    const B = byId.get(best.b)!;
    segs.push({ ax: A.x, ay: A.y, bx: B.x, by: B.y });
  }
  // ring edge: two farthest-apart towns get a second road
  let far: { a: TownDef; b: TownDef; d: number } | null = null;
  for (const a of townDefs) for (const b of townDefs) {
    if (a.id >= b.id) continue;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (!far || d > far.d) far = { a, b, d };
  }
  if (far && roads.length > 2) {
    roads.push({ from: far.a.id, to: far.b.id });
    segs.push({ ax: far.a.x, ay: far.a.y, bx: far.b.x, by: far.b.y });
  }

  // POIs — placed on their biome, away from towns.
  const pois: PoiDef[] = [];
  for (const spec of POI_SPECS) {
    const spot = findSpot(bare, g, spec.biome, {
      minTownDist: spec.kind === 'gate' ? 140 : 60,
      minPoiDist: 45,
      towns,
      pois,
      capital,
    });
    towns.push(spot); // reuse spacing list
    pois.push({
      id: spec.id,
      name: spec.name,
      kind: spec.kind,
      x: spot.x,
      y: spot.y,
      biome: spec.biome,
      battle: spec.battle,
      loot: spec.loot,
      description: spec.description,
    });
    towns.pop();
  }

  const world: WorldDef = {
    seed,
    size: WORLD_SIZE,
    towns: townDefs,
    pois,
    roads,
    startTown: 'loomreach',
  };

  return { world, factions: buildFactions(), events: buildEvents() };
}

/** Re-export for tests: the exact stamp/road structure the runtime builds. */
export function stampsFor(world: WorldDef): { towns: { x: number; y: number; radius: number; biome: string }[]; roads: { ax: number; ay: number; bx: number; by: number }[] } {
  const byId = new Map(world.towns.map((t) => [t.id, t]));
  return {
    towns: world.towns.map((t) => ({ x: t.x, y: t.y, radius: t.radius, biome: t.biome })),
    roads: world.roads.flatMap((r) => {
      const a = byId.get(r.from);
      const b = byId.get(r.to);
      return a && b ? [{ ax: a.x, ay: a.y, bx: b.x, by: b.y }] : [];
    }),
  };
}

export { OCEAN };
