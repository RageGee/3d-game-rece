/**
 * Content factory orchestrator. Every generator runs in a fixed order against
 * one master seed; `buildContent` returns the in-memory bundle (used by tests),
 * `serializeBundle` turns it into the sharded files the game loads.
 */
import type {
  AbilityDef, BattleDef, CharacterDef, ContentManifest, DialogueGraph,
  EncounterTable, EvolutionDef, FactionDef, ItemDef, LootTable, MoveDef,
  QuestDef, RecipeDef, ShopDef, SpeciesDef, SkillDef, TypeSystem, BiomeDef,
  WeatherDef, WorldDef, WorldEventDef,
} from '../../src/content/schema.ts';
import { SCHEMA_VERSION } from '../../src/content/schema.ts';
import { MASTER_SEED, shard, subSeed, toJson } from './lib/util.ts';

import { buildTypeSystem } from './gen/types.ts';
import { buildSkills } from './gen/skills.ts';
import { buildBiomes, buildWeather } from './gen/biomes.ts';
import { buildWorld } from './gen/world.ts';
import { buildAbilities } from './gen/abilities.ts';
import { buildMoves } from './gen/moves.ts';
import { buildItems } from './gen/items.ts';
import { buildRecipes } from './gen/recipes.ts';
import { buildSpecies } from './gen/species.ts';
import { buildEncounters, buildLoot } from './gen/encounters.ts';
import { buildShops } from './gen/shops.ts';
import { buildBattles } from './gen/battles.ts';
import { buildCharacters } from './gen/characters.ts';
import { buildQuests } from './gen/quests.ts';
import { buildDialogue } from './gen/dialogue.ts';

export interface Bundle {
  types: TypeSystem;
  skills: SkillDef[];
  biomes: BiomeDef[];
  weather: WeatherDef[];
  world: WorldDef;
  factions: FactionDef[];
  events: WorldEventDef[];
  abilities: AbilityDef[];
  moves: MoveDef[];
  items: ItemDef[];
  recipes: RecipeDef[];
  species: SpeciesDef[];
  evolutions: EvolutionDef[];
  encounters: EncounterTable[];
  loot: LootTable[];
  shops: ShopDef[];
  battles: BattleDef[];
  characters: CharacterDef[];
  quests: QuestDef[];
  dialogue: DialogueGraph[];
}

export interface FileSpec {
  path: string;
  json: string;
  records: number;
}

export const SPECIES_SHARD = 100;
export const CHARACTER_SHARD = 100;

export function buildContent(seed: number = MASTER_SEED): Bundle {
  const types = buildTypeSystem();
  const skills = buildSkills();
  const biomes = buildBiomes();
  const weather = buildWeather();
  const { world, factions, events } = buildWorld(seed);
  const abilities = buildAbilities();
  const moveBundle = buildMoves(seed);
  const items = buildItems();
  const recipes = buildRecipes();
  const { species, evolutions } = buildSpecies(seed, moveBundle, abilities, biomes, types);
  const encounters = buildEncounters(seed, species, evolutions, biomes);
  const loot = buildLoot();
  const shops = buildShops(seed, world.towns, items);
  const battles = buildBattles(seed, species, world);
  const characters = buildCharacters(seed, world, shops, encounters);
  const quests = buildQuests(seed, characters, items, world.towns);
  const dialogue = buildDialogue(seed, characters, quests, species);

  return {
    types,
    skills,
    biomes,
    weather,
    world,
    factions,
    events,
    abilities,
    moves: moveBundle.moves,
    items,
    recipes,
    species,
    evolutions,
    encounters,
    loot,
    shops,
    battles,
    characters,
    quests,
    dialogue,
  };
}

export function serializeBundle(b: Bundle): FileSpec[] {
  const files: FileSpec[] = [];
  const push = (path: string, data: unknown, records: number): void => {
    files.push({ path, json: toJson(data), records });
  };

  push('types.json', b.types, b.types.defs.length);
  push('skills.json', b.skills, b.skills.length);
  push('biomes.json', b.biomes, b.biomes.length);
  push('weather.json', b.weather, b.weather.length);
  push('world.json', b.world, b.world.towns.length + b.world.pois.length);
  push('factions.json', b.factions, b.factions.length);
  push('events.json', b.events, b.events.length);
  push('abilities.json', b.abilities, b.abilities.length);
  push('moves.json', b.moves, b.moves.length);
  push('recipes.json', b.recipes, b.recipes.length);
  push('evolutions.json', b.evolutions, b.evolutions.length);
  push('encounters.json', b.encounters, b.encounters.length);
  push('loot.json', b.loot, b.loot.length);
  push('shops.json', b.shops, b.shops.length);
  push('battles.json', b.battles, b.battles.length);
  push('quests.json', b.quests, b.quests.length);

  b.species.forEach((s, i) => {
    const idx = Math.floor(i / SPECIES_SHARD);
    if (i % SPECIES_SHARD === 0) {
      files.push({
        path: `species/shard-${String(idx).padStart(2, '0')}.json`,
        json: toJson(b.species.slice(idx * SPECIES_SHARD, (idx + 1) * SPECIES_SHARD)),
        records: Math.min(SPECIES_SHARD, b.species.length - idx * SPECIES_SHARD),
      });
    }
    void s;
  });

  b.characters.forEach((c, i) => {
    const idx = Math.floor(i / CHARACTER_SHARD);
    if (i % CHARACTER_SHARD === 0) {
      files.push({
        path: `characters/shard-${String(idx).padStart(2, '0')}.json`,
        json: toJson(b.characters.slice(idx * CHARACTER_SHARD, (idx + 1) * CHARACTER_SHARD)),
        records: Math.min(CHARACTER_SHARD, b.characters.length - idx * CHARACTER_SHARD),
      });
    }
    void c;
  });

  b.dialogue.forEach((g) => push(`dialogue/${g.id}.json`, g, Object.keys(g.nodes).length));

  void subSeed;
  return files;
}

export function buildManifest(b: Bundle, files: FileSpec[]): ContentManifest {
  const counts: Record<string, number> = {
    types: b.types.defs.length,
    abilities: b.abilities.length,
    moves: b.moves.length,
    species: b.species.length,
    evolutionLines: countLines(b.evolutions),
    forms: b.species.reduce((n, s) => n + (s.forms?.length ?? 0), 0),
    items: b.items.length,
    recipes: b.recipes.length,
    characters: b.characters.length,
    quests: b.quests.length,
    dialogueGraphs: b.dialogue.length,
    biomes: b.biomes.length,
    towns: b.world.towns.length,
    pois: b.world.pois.length,
    encounters: b.encounters.length,
    lootTables: b.loot.length,
    shops: b.shops.length,
    battles: b.battles.length,
    factions: b.factions.length,
    skills: b.skills.length,
    events: b.events.length,
  };
  return {
    schemaVersion: SCHEMA_VERSION,
    generatorVersion: 'mythweave-factory-1.0.0',
    seed: b.world.seed,
    generatedAt: '1970-01-01T00:00:00.000Z', // deterministic; overwritten at write time
    counts,
    files: files.map((f) => ({ path: f.path, bytes: f.json.length, records: f.records })),
  };
}

function countLines(evolutions: EvolutionDef[]): number {
  const targets = new Set(evolutions.map((e) => e.from));
  const roots = evolutions.filter((e) => !targets.has(e.from)).map((e) => e.from);
  const all = new Set([...roots, ...evolutions.map((e) => e.from), ...evolutions.map((e) => e.to)]);
  return roots.length + (all.size - targets.size - roots.length); // roots + single-stage species
}

export { shard };
