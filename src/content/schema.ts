/**
 * MYTHWEAVE content schema — the single source of truth for every record the
 * content factory generates and every system the game consumes.
 *
 * Design rules (see docs/CONTENT-ARCHITECTURE.md):
 *  - Normalized: one concern per file family; cross-references by stable id.
 *  - Stable ids: `sp_…` species, `ch_…` characters, `it_…` items, `mv_…` moves,
 *    `ab_…` abilities, `q_…` quests, `sh_…` shops, `bt_…` battles, `dl_…` dialogue.
 *  - Schema version gates save migrations and content loading.
 *  - Nothing here is franchise-derived: original names, lore and numbers only.
 */

export const SCHEMA_VERSION = 1;

/* ------------------------------------------------------------------ types */

export type TypeId =
  | 'ember' | 'tidal' | 'verdant' | 'stone' | 'gale' | 'frost'
  | 'volt' | 'umbral' | 'lumen' | 'toxin' | 'alloy' | 'wisp'
  | 'psyche' | 'brawl' | 'drake' | 'beast' | 'chitin' | 'mystic';

export interface TypeDef {
  id: TypeId;
  name: string;
  color: string;
  blurb: string;
}

/** attacker type id → defender type id → damage multiplier (0, 0.5, 1, 2). */
export type TypeChart = Record<string, Record<string, number>>;

export interface TypeSystem {
  defs: TypeDef[];
  chart: TypeChart;
}

/* -------------------------------------------------------------- abilities */

export type AbilityTrigger =
  | 'battleStart' | 'switchIn' | 'switchOut' | 'turnEnd' | 'turnStart'
  | 'beforeHit' | 'afterHit' | 'onDamaged' | 'onBoost' | 'onStatus'
  | 'onMove' | 'onFaint' | 'onEntryHazard' | 'passive';

export type AbilityOp =
  | 'statBoost'        // params: stat, stages, self?
  | 'damageBoost'      // params: type?, category?, mult, (stacks additively with weather)
  | 'damageReduce'     // params: type?, mult
  | 'typeImmunity'     // params: type (immune + optional heal/status cleanse)
  | 'statusImmunity'   // params: status
  | 'statusOnContact'  // params: status, chance — attacker gets status when hitting this
  | 'healPerTurn'      // params: frac of max hp
  | 'healOnHit'        // params: frac of damage dealt
  | 'restoreOnSwitch'  // params: frac
  | 'weatherBoost'     // params: weather, type, mult (damage in weather)
  | 'critBoost'        // params: chance (0..1 extra crit roll)
  | 'priorityBoost'    // params: min (raise min priority)
  | 'escapeBoost'      // params: mult (run chance)
  | 'captureBoost'     // params: bonus (capture odds against this)
  | 'stagesOnFaint'    // params: stat, stages, foe (on ally faint → foe drop)
  | 'endure'           // params: chance (survive lethal hit at 1 hp, once per battle per holder)
  | 'statResetOnEntry' // params: none — resets foe stat stages on switch in
  | 'weatherSummon'    // params: weather
  | 'boostOnStatus'    // params: stat, stages (self when afflicted)
  | 'pinpoint'         // params: chance (ignores accuracy check)
  | 'secondWind';      // params: frac (heal when HP drops below 25% first time)

export interface AbilityHook {
  trigger: AbilityTrigger;
  op: AbilityOp;
  params?: Record<string, number | string | boolean>;
  chance?: number; // 0..1 when the hook rolls
}

export interface AbilityDef {
  id: string;
  name: string;
  description: string;
  tier: 1 | 2 | 3;
  hooks: AbilityHook[];
  /** Hidden abilities are rarer and stronger on average. */
  hidden?: boolean;
}

/* ------------------------------------------------------------------ moves */

export type MoveCategory = 'physical' | 'special' | 'status';
export type StatusAilment = 'scorch' | 'toxin' | 'static' | 'lull' | 'frost' | 'frenzy';
export type StatKey = 'hp' | 'atk' | 'def' | 'spatk' | 'spdef' | 'spd';
export type WeatherId = 'rain' | 'sun' | 'hail' | 'sand' | 'none';
export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export type MoveEffect =
  | { op: 'damage' }
  | { op: 'heal'; frac: number }
  | { op: 'cureStatus' }
  | { op: 'cureAllyStatus' }
  | { op: 'applyStatus'; status: StatusAilment; chance: number }
  | { op: 'boost'; stat: StatKey; stages: number; target: 'self' | 'foe'; chance?: number }
  | { op: 'drain'; frac: number }
  | { op: 'recoil'; frac: number }
  | { op: 'multiHit'; min: number; max: number }
  | { op: 'fixedDamage'; amount: number }
  | { op: 'percentDamage'; frac: number }
  | { op: 'flinch'; chance: number }
  | { op: 'confuse'; chance: number }
  | { op: 'weather'; weather: WeatherId; chance?: number }
  | { op: 'protect' }
  | { op: 'pivot'; target: 'self' | 'foe' }
  | { op: 'healTeam'; frac: number }
  | { op: 'cleanse' }
  | { op: 'critRate'; stages: number; target: 'self' | 'foe' }
  | { op: 'copyStats' } // copy target's stat stages onto self
  | { op: 'drainMax'; frac: number } // damage = user's missing HP fraction

export interface MoveDef {
  id: string;
  name: string;
  type: TypeId;
  category: MoveCategory;
  power: number;      // 0 for status moves
  accuracy: number;   // 0 = never misses
  pp: number;
  priority: number;   // -7..+5
  effects: MoveEffect[];
  target: 'foe' | 'self' | 'ally' | 'allFoes';
  contact: boolean;
  sound?: boolean;
  description: string;
  /** Learned by tutors / machines — listed per species too. */
  usableField?: boolean; // overworld field use (cut/smash/surf/lantern)
}

/* ---------------------------------------------------------------- species */

export type GrowthCurve = 'fast' | 'mediumFast' | 'mediumSlow' | 'slow' | 'erratic' | 'fluctuating';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type Temperament =
  | 'docile' | 'skittish' | 'territorial' | 'curious' | 'fierce'
  | 'playful' | 'stoic' | 'mischievous';
export type CombatRole =
  | 'striker' | 'tank' | 'bruiser' | 'support' | 'sweeper'
  | 'wall' | 'trickster' | 'sniper' | 'guardian' | 'harbinger';
export type TraversalKind =
  | 'ride' | 'swim' | 'fly' | 'smash' | 'cut' | 'glide' | 'lantern' | 'dig';

export interface BaseStats {
  hp: number; atk: number; def: number; spatk: number; spdef: number; spd: number;
}

/** Procedural art recipe consumed by src/art/creatureArt.ts. */
export interface ArtRecipe {
  plan: string;          // body-plan id, e.g. 'quadruped', 'serpent', 'avian'
  seed: number;
  palette: string[];     // 4 hex colors: primary, secondary, accent, eye
  scale: number;         // relative size in battle/field (0.6..1.8)
  features: string[];    // anatomy feature ids: 'horns','wings','shell','fin','frill','spikes','mask','mane','tailBlade','lantern'
  patterning: string;    // 'solid' | 'stripes' | 'spots' | 'gradient' | 'banded' | 'belly'
  shading: 'flat' | 'soft' | 'hard';
}

export interface FormDef {
  id: string;
  name: string;
  /** Overrides applied over the base species. */
  types?: TypeId[];
  statMods?: Partial<BaseStats>;
  art?: Partial<ArtRecipe>;
  condition: string; // human-readable unlock condition
}

export interface LevelMove {
  level: number;
  move: string; // mv_ id
}

export interface SpeciesDef {
  id: string;
  dex: number;
  name: string;
  genus: string;              // classification, e.g. "Ember Cub"
  types: TypeId[];            // 1..2
  baseStats: BaseStats;
  abilities: { common: string[]; hidden: string }; // ab_ ids
  growth: GrowthCurve;
  catchRate: number;          // 3..255 (higher = easier)
  baseExp: number;
  levelMoves: LevelMove[];
  tutorMoves: string[];       // additional mv_ ids
  habitats: string[];         // biome ids
  /** Preferred wild conditions (encounters.json has the actual spawn tables). */
  activeTime: DayPhase[] | 'any';
  weather: WeatherId[] | 'any';
  rarity: Rarity;
  temperament: Temperament;
  role: CombatRole;
  traversal: TraversalKind[];
  art: ArtRecipe;
  lore: string;
  flags: {
    legendary?: boolean;
    mythical?: boolean;
    aquatic?: boolean;
    nocturnal?: boolean;
    starter?: boolean;
    fossil?: boolean;
  };
  /** Alternate forms (aether variants) unlocked by condition. */
  forms?: FormDef[];
  heightM: number;
  weightKg: number;
}

export interface EvolutionDef {
  from: string;
  to: string;
  method:
    | { kind: 'level'; level: number }
    | { kind: 'item'; item: string }
    | { kind: 'friendship'; atLeast: number }
    | { kind: 'weather'; weather: WeatherId }
    | { kind: 'location'; biome: string }
    | { kind: 'move'; move: string }
    | { kind: 'trade' }; // "loom-ritual" with an item — represented by item kind in game
}

/* ------------------------------------------------------------- characters */

export type CharacterRole =
  | 'merchant' | 'questGiver' | 'guard' | 'trainer' | 'artisan'
  | 'researcher' | 'healer' | 'innkeep' | 'station' | 'villager'
  | 'story' | 'factionLeader' | 'elder' | 'bard' | 'chef' | 'warden';

export type BuildKind = 'slim' | 'stocky' | 'tall' | 'short' | 'round';

export interface Appearance {
  skin: string;       // palette key
  hair: string;       // style id
  hairColor: string;
  outfit: string;     // style id by profession family
  outfitColor: string;
  accent: string;
  build: BuildKind;
}

export interface TrainerTeamEntry {
  species: string;
  level: number;
  moveIds?: string[];
}

export interface CharacterDef {
  id: string;
  name: string;
  profession: string;
  role: CharacterRole;
  town: string;        // town id or 'road'
  faction: string;     // faction id
  personality: string[];
  appearance: Appearance;
  portraitSeed: number;
  greeting: string;
  idle: string[];
  farewell: string;
  shopId?: string;
  questIds?: string[];
  trainer?: {
    team: TrainerTeamEntry[];
    reward: number;
    winLine: string;
    loseLine: string;
  };
  storyTag?: string;   // links to main-story dialogue/battles
  /** Social links within a town (written by the character factory). */
  relationship?: { type: 'partner' | 'sibling' | 'mentor' | 'rival'; ch2: string };
  /** One-line flavor written by the factory. */
  lore?: string;
}

/* ------------------------------------------------------------------ items */

export type ItemCategory =
  | 'weapon' | 'armor' | 'accessory' | 'tool' | 'consumable' | 'sigil'
  | 'material' | 'component' | 'food' | 'quest' | 'upgrade';

export type WeaponClass =
  | 'blade' | 'greatblade' | 'dagger' | 'spear' | 'staff' | 'bow' | 'hammer' | 'talisman';

export type SkillId =
  | 'logging' | 'mining' | 'herbalism' | 'foraging' | 'fishing'
  | 'cooking' | 'smithing' | 'weaving' | 'alchemy';

export type ItemEffect =
  | { op: 'heal'; amount: number }
  | { op: 'healFrac'; frac: number }
  | { op: 'cure'; status: StatusAilment | 'all' | 'confusion' }
  | { op: 'restorePP'; amount: number }
  | { op: 'expBoost'; mult: number; battles: number }
  | { op: 'captureBonus'; bonus: number }
  | { op: 'battleBuff'; stat: StatKey; stages: number }
  | { op: 'revive'; frac: number }
  | { op: 'skillXp'; skill: SkillId; amount: number }
  | { op: 'escape'; };

export interface FoodBuff {
  stat: StatKey;
  stages: number;
}

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  tier: number;         // 1..6 progression tier
  rarity: Rarity;
  price: number;
  sellPrice: number;
  description: string;
  stackable: boolean;
  slot?: 'weapon' | 'armor' | 'accessory';
  weaponClass?: WeaponClass;
  armorClass?: 'light' | 'medium' | 'heavy';
  /** Equipment stat modifiers. */
  stats?: Partial<BaseStats>;
  /** Accuracy / crit / evade modifiers for weapons & accessories. */
  combat?: { accuracy?: number; crit?: number; evade?: number };
  effects?: ItemEffect[];
  /** Tools: gathering power gated by skill level. */
  gatherSkill?: SkillId;
  gatherPower?: number;
  /** Upgrade materials: raise equipment tier by 1 when at matching tier. */
  upgradeFor?: ItemCategory; // weapon/armor only
  food?: { buffs: FoodBuff[]; durationTurns: number };
  art: { icon: string }; // icon recipe id consumed by art/iconArt.ts
}

export interface RecipeDef {
  id: string;
  station: StationId;
  result: { item: string; qty: number };
  inputs: { item: string; qty: number }[];
  skill?: { id: SkillId; level: number };
  xp: number;
  discovery: 'known' | 'recipeItem';
  note?: string;
}

export type StationId =
  | 'forge' | 'workbench' | 'loom' | 'kitchen' | 'alchemyTable' | 'campfire';

/* ----------------------------------------------------------------- skills */

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
  /** XP required for each level 1..10 (cumulative from level 0). */
  levelThresholds: number[];
  station?: StationId; // crafting skills level up at their station
}

/* ---------------------------------------------------------- world & biomes */

export interface BiomePalette {
  ground: string[];   // 4 hex, darkest → lightest base
  accent: string[];   // decorative tile colors
  props: string[];    // prop tint palette
}

export interface BiomeDef {
  id: string;
  name: string;
  palette: BiomePalette;
  encounterRate: number;      // per-step base chance in thickets (0..1)
  weather: WeatherId[];       // possible weather
  gatherNodes: string[];      // node type ids available here
  /** Gathering node loot tier unlocked in this biome (1..3). */
  gatherTier: 1 | 2 | 3;
  travelCost: number;         // movement friction (1 = normal)
  blurb: string;
}

export interface WeatherDef {
  id: WeatherId;
  name: string;
  battleNote: string;
  fieldNote: string;
}

/* --------------------------------------------------------------- NPCs/quests */

export interface QuestObjective {
  kind: 'catch' | 'defeat' | 'gather' | 'deliver' | 'talk' | 'reach' | 'craft' | 'boss';
  species?: string;
  type?: TypeId;
  item?: string;
  target?: string;    // character / poi / town id
  biome?: string;     // biome id for catch/defeat/reach in the wild
  count: number;
  label: string;      // shown in quest log
}

export interface QuestRewards {
  coins: number;
  exp: number;
  items: { item: string; qty: number }[];
  skillXp?: { skill: SkillId; amount: number }[];
  standing?: { faction: string; amount: number };
}

export interface QuestDef {
  id: string;
  title: string;
  summary: string;
  giver: string;              // character id
  kind: 'main' | 'side' | 'faction' | 'story';
  difficulty: 1 | 2 | 3 | 4 | 5;
  prerequisites: string[];    // quest ids
  objectives: QuestObjective[];
  rewards: QuestRewards;
  next?: string;              // chain continuation quest id
  repeatable?: boolean;
  board?: string;             // town quest board id
  /** Spoken lines shown by the giver in each state. */
  lines?: { accept: string; progress: string; complete: string; prereq?: string };
}

/* --------------------------------------------------------------- dialogue */

export type DialogueEffect =
  | { type: 'startQuest'; quest: string }
  | { type: 'turnInQuest'; quest: string }
  | { type: 'openShop'; shop: string }
  | { type: 'healParty' }
  | { type: 'openStorage' }
  | { type: 'openCraft' }
  | { type: 'giveItem'; item: string; qty: number }
  | { type: 'takeItem'; item: string; qty: number }
  | { type: 'giveCreature'; creature: string }
  | { type: 'setFlag'; flag: string }
  | { type: 'battle'; battle: string }
  | { type: 'teachMove'; move: string }
  | { type: 'standing'; faction: string; delta: number }
  | { type: 'ending'; endingId: string }
  | { type: 'none' };

export interface DialogueChoice {
  text: string;
  next: string;               // node id within same graph, or 'end'
  effect?: DialogueEffect;
}

export interface DialogueNode {
  id: string;
  speaker?: string;
  text: string;
  choices?: DialogueChoice[];
  next?: string;
  effect?: DialogueEffect;
  /** Conditions for nodes that only appear sometimes. */
  when?: { flag?: string; quest?: string; questState?: 'active' | 'complete' | 'available' };
}

export interface DialogueGraph {
  id: string;
  nodes: Record<string, DialogueNode>;
  entry: string;
}

/* ---------------------------------------------------------------- battles */

export interface BattleDef {
  id: string;
  kind: 'trainer' | 'leader' | 'rift' | 'boss' | 'rival';
  name: string;
  team: TrainerTeamEntry[];
  reward: QuestRewards;
  intro: string;
  loseLine: string;
  winLine: string;
  /** Required party size / heal before fight etc. flags. */
  prereqLevel?: number;
  field?: 'rift' | 'arena' | 'wild';
}

/* ------------------------------------------------------------------- loot */

export interface LootEntry {
  item: string;
  weight: number;
  minQty: number;
  maxQty: number;
}

export interface LootTable {
  id: string;
  entries: LootEntry[];
}

export interface EncounterEntry {
  species: string;
  minLevel: number;
  maxLevel: number;
  weight: number;
  time?: DayPhase[];
  weather?: WeatherId[];
}

export interface EncounterTable {
  id: string;          // biome id
  thicket: EncounterEntry[];
  fishing?: EncounterEntry[];
}

/* ------------------------------------------------------------------ shops */

export interface ShopStock {
  item: string;
  price?: number;      // override
  stock?: number;      // finite stock (default infinite)
}

export interface ShopDef {
  id: string;
  name: string;
  kind: 'general' | 'weapon' | 'armor' | 'apothecary' | 'sigil' | 'grocer' | 'oddities';
  town: string;
  inventory: ShopStock[];
  buyRate: number;     // multiplier on sellPrice when player sells
}

/* ----------------------------------------------------------------- world */

export type StationKind = StationId | 'storage' | 'heal' | 'questBoard' | 'travel';

export type BuildingKind =
  | 'house' | 'cottage' | 'shop' | 'guild' | 'tower' | 'hall' | 'stable' | 'shrine';

export interface BuildingDef {
  /** Tile offsets from town centre. */
  x: number;
  y: number;
  w: number;
  h: number;
  kind: BuildingKind;
  seed: number;
  label?: string;
}

export interface StationSpot {
  kind: StationKind;
  /** Absolute tile coordinates. */
  x: number;
  y: number;
}

export interface TownDef {
  id: string;
  name: string;
  x: number;
  y: number;
  radius: number;
  biome: string;
  faction: string;
  stations: StationKind[];
  stationSpots: StationSpot[];
  buildings: BuildingDef[];
  description: string;
  tier: number;        // shop tier / level band of the area
}

export type PoiKind = 'rift' | 'shrine' | 'landmark' | 'gate' | 'vault';

export interface PoiDef {
  id: string;
  name: string;
  kind: PoiKind;
  x: number;
  y: number;
  biome: string;
  battle?: string;     // battle id for rifts/bosses
  loot?: string;       // loot table for vaults
  description: string;
}

export interface WorldDef {
  seed: number;
  size: number;            // square tile count
  towns: TownDef[];
  pois: PoiDef[];
  roads: { from: string; to: string }[];
  startTown: string;
}

/* --------------------------------------------------------------- factions */

export interface FactionDef {
  id: string;
  name: string;
  color: string;
  hq: string;             // town id
  leader: string;         // character id
  description: string;
  ideals: string[];
}

/* ------------------------------------------------------------- world events */

export interface WorldEventDef {
  id: string;
  name: string;
  description: string;
  /** Weighted chance per in-game day. */
  weight: number;
  effects: {
    encounterRarityBoost?: { rarity: Rarity; mult: number };
    weatherLock?: WeatherId;
    gatherBoost?: { skill: SkillId; mult: number };
  };
}

/* -------------------------------------------------------------- aggregate */

export interface ContentManifest {
  schemaVersion: number;
  generatorVersion: string;
  seed: number;
  generatedAt: string;
  counts: Record<string, number>;
  files: { path: string; bytes: number; records: number }[];
}

export interface GameContent {
  manifest: ContentManifest;
  types: TypeSystem;
  abilities: AbilityDef[];
  moves: MoveDef[];
  species: SpeciesDef[];
  evolutions: EvolutionDef[];
  items: ItemDef[];
  recipes: RecipeDef[];
  skills: SkillDef[];
  characters: CharacterDef[];
  quests: QuestDef[];
  dialogue: DialogueGraph[];
  biomes: BiomeDef[];
  weather: WeatherDef[];
  encounters: EncounterTable[];
  loot: LootTable[];
  shops: ShopDef[];
  battles: BattleDef[];
  world: WorldDef;
  factions: FactionDef[];
  events: WorldEventDef[];
}
