/**
 * Runtime content loader — fetches the generated dataset from public/data
 * (sharded JSON) and builds lookup indexes the game systems use.
 */
import type {
  AbilityDef, BattleDef, BiomeDef, CharacterDef, ContentManifest, DialogueGraph,
  EncounterTable, EvolutionDef, GameContent, ItemDef, LootTable, MoveDef, QuestDef,
  RecipeDef, ShopDef, SkillDef, SpeciesDef, TownDef, TypeDef,
} from '../content/schema.ts';

export interface ContentDB extends Omit<GameContent, 'manifest'> {
  /** present when loaded through loadContent(); derived builds omit it. */
  manifest?: ContentManifest;
  speciesById: Map<string, SpeciesDef>;
  movesById: Map<string, MoveDef>;
  itemsById: Map<string, ItemDef>;
  abilitiesById: Map<string, AbilityDef>;
  charactersById: Map<string, CharacterDef>;
  questsById: Map<string, QuestDef>;
  dialogueById: Map<string, DialogueGraph>;
  shopsById: Map<string, ShopDef>;
  battlesById: Map<string, BattleDef>;
  recipesById: Map<string, RecipeDef>;
  lootById: Map<string, LootTable>;
  biomesById: Map<string, BiomeDef>;
  townsById: Map<string, TownDef>;
  typeById: Map<string, TypeDef>;
  typeColor: Map<string, string>;
  /** species id → outgoing evolution (first match). */
  evolutionFrom: Map<string, EvolutionDef>;
  encounterByBiome: Map<string, EncounterTable>;
  skillById: Map<string, SkillDef>;
}

const byId = <T extends { id: string }>(arr: T[]): Map<string, T> =>
  new Map(arr.map((x) => [x.id, x]));

export function indexContent(data: Omit<GameContent, 'manifest'> & { manifest?: ContentManifest }): ContentDB {
  const evolutionFrom = new Map<string, EvolutionDef>();
  for (const e of data.evolutions) if (!evolutionFrom.has(e.from)) evolutionFrom.set(e.from, e);
  return {
    ...data,
    speciesById: byId(data.species),
    movesById: byId(data.moves),
    itemsById: byId(data.items),
    abilitiesById: byId(data.abilities),
    charactersById: byId(data.characters),
    questsById: byId(data.quests),
    dialogueById: byId(data.dialogue),
    shopsById: byId(data.shops),
    battlesById: byId(data.battles),
    recipesById: byId(data.recipes),
    lootById: byId(data.loot),
    biomesById: byId(data.biomes),
    townsById: byId(data.world.towns),
    typeById: byId(data.types.defs),
    typeColor: new Map(data.types.defs.map((t) => [t.id, t.color])),
    evolutionFrom,
    encounterByBiome: byId(data.encounters),
    skillById: byId(data.skills),
  };
}

/**
 * Fetch the whole dataset. `base` defaults to Vite's BASE_URL + data/.
 * Works in dev ('/data/…') and under a project Pages base ('/repo/data/…').
 */
/** fetch with bounded retries — static hosts occasionally 503 under burst. */
async function fetchJsonRetry(url: string, tries = 4): Promise<unknown> {
  let lastStatus = 0;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt > 0) await new Promise((r) => setTimeout(r, 150 * attempt));
    try {
      const res = await fetch(url);
      lastStatus = res.status;
      if (res.ok) return await res.json();
    } catch {
      /* network blip — retry */
    }
  }
  throw new Error(`content file missing: ${url} (${lastStatus})`);
}

/** run promise-producing tasks with a small concurrency window. */
async function inBatches<T>(items: T[], width: number, fn: (t: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(width, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i]);
    }
  });
  await Promise.all(workers);
}

export async function loadContent(base?: string): Promise<ContentDB> {
  const root = base ?? `${import.meta.env.BASE_URL}data/`;
  const manifest = (await fetchJsonRetry(`${root}manifest.json`)) as ContentManifest;

  const fetched = new Map<string, unknown>();
  await inBatches(manifest.files, 6, async (f) => {
    fetched.set(f.path, await fetchJsonRetry(`${root}${f.path}`));
  });

  const pick = <T>(path: string, fallback: T): T => {
    const v = fetched.get(path);
    return v === undefined ? fallback : (v as T);
  };

  const data: GameContent = {
    manifest,
    types: pick('types.json', { defs: [], chart: {} }),
    abilities: pick('abilities.json', []),
    moves: pick('moves.json', []),
    species: shardAll<SpeciesDef>(fetched, 'species/'),
    evolutions: pick('evolutions.json', []),
    items: pick('items.json', []),
    recipes: pick('recipes.json', []),
    skills: pick('skills.json', []),
    characters: shardAll<CharacterDef>(fetched, 'characters/'),
    quests: pick('quests.json', []),
    dialogue: dialogueAll(fetched),
    biomes: pick('biomes.json', []),
    weather: pick('weather.json', []),
    encounters: pick('encounters.json', []),
    loot: pick('loot.json', []),
    shops: pick('shops.json', []),
    battles: pick('battles.json', []),
    world: pick('world.json', { seed: 0, size: 0, towns: [], pois: [], roads: [], startTown: '' }),
    factions: pick('factions.json', []),
    events: pick('events.json', []),
  };
  return indexContent(data);
}

function shardAll<T>(fetched: Map<string, unknown>, prefix: string): T[] {
  const out: T[] = [];
  const paths = [...fetched.keys()].filter((p) => p.startsWith(prefix)).sort();
  for (const path of paths) {
    const value = fetched.get(path);
    if (Array.isArray(value)) out.push(...(value as T[]));
  }
  return out;
}

function dialogueAll(fetched: Map<string, unknown>): DialogueGraph[] {
  const out: DialogueGraph[] = [];
  const paths = [...fetched.keys()].filter((p) => p.startsWith('dialogue/')).sort();
  for (const path of paths) {
    const value = fetched.get(path);
    if (value && typeof value === 'object') out.push(value as DialogueGraph);
  }
  return out;
}
