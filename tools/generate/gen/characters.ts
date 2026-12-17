/**
 * Character factory — ~1,030 generated townsfolk plus the 10 fixed story cast.
 * Unique names, unique ids, varied modular appearances, functional roles
 * (merchants bound to shops, trainers with real teams, quest givers…).
 */
import type {
  CharacterDef, Appearance, PersonalityTrait, ShopDef,
  TownDef, WorldDef, EncounterTable,
} from '../../../src/content/schema.ts';
import { makeCharacterName } from '../lib/characterNames.ts';
import { Gen, subSeed, MASTER_SEED, IdPool, slugify, clamp } from '../lib/util.ts';

const SKINS = ['#f2c9a5', '#e0ac82', '#c98a5f', '#9c6644', '#7a4a2e', '#5b3520'];
const HAIRS = ['short', 'cropped', 'long', 'ponytail', 'braided', 'topknot', 'wild', 'bald', 'bob', 'mohawk'];
const HAIR_COLORS = ['#2b2118', '#4a3423', '#7a5230', '#b98a45', '#d9c46a', '#8a8a94', '#c94f4f', '#4f6bc9'];
const OUTFITS = ['tunic', 'coat', 'apron', 'robe', 'leathers', 'caleche', 'wrap', 'brigandine', 'dress', 'tabard'];
const OUTFIT_COLORS = ['#7a4a2e', '#3f5f4a', '#4a4f7a', '#7a3f52', '#6b6b3a', '#3a5a6b', '#6b4a7a', '#5a5a5a'];
const ACCENTS = ['#c94f4f', '#4f8fc9', '#5fc97a', '#c9a94f', '#9f5fc9', '#c97a4f', '#4fc9c1', '#c9c94f'];
const BUILDS = ['slight', 'average', 'sturdy', 'tall', 'broad'];

const QUIRKS = [
  'collects lost buttons', 'talks to bees', 'hums half-remembered sea shanties',
  'never sits with their back to a door', 'bakes too much and gives it away',
  'quotes road signs at odd moments', 'keeps a journal of every storm',
  'names every tool they own', 'racewalks everywhere and arrives breathless',
  'practices calligraphy on fogged windows', 'swears the moon follows them',
  'refuses to step on threshold cracks', 'learns every new song by ear',
  'trades gossip for tea', 'can nap standing up', 'fixes clocks that were not broken',
  'draws maps of places that do not exist', 'always knows the tide time',
  'apologizes to furniture', 'keeps one glove for luck', 'counts stitches under their breath',
  'challenges strangers to arm-wrestling', 'collects interesting rocks',
  'whistles warnings before they speak', 'reads aloud to no one in particular',
  'has an opinion about every soup', 'practices signatures for autographs',
  'remembers every face and forgets every name', 'braids ribbons into everything',
  'races pigeons and claims victories',
];

const TEMPERAMENTS: Temperament[] = ['docile', 'skittish', 'territorial', 'curious', 'fierce', 'playful', 'stoic', 'mischievous'];

const GREETINGS: Record<CharacterDef['role'], string[]> = {
  villager: ['Morning! Mind the loose cobble.', 'Lovely day for it.', 'You are not from around here, are you?'],
  merchant: ['Looking to trade? I keep honest scales.', 'Best stock this side of the Loom.', 'Take your time — the wares are not going anywhere.'],
  guard: ['State your business. ...Joking. Mostly.', 'Keep your line tidy out there.', 'Trouble walks two-legged more often than four.'],
  trainer: ['Want a sparring round? I could use the practice.', 'My team has been itching for a real contest.', 'You look like you can hold a line.'],
  questGiver: ['You look capable. I could use a hand.', 'Odd job, honest pay. Interested?', 'Do you have a moment? The wilds have been restless.'],
  artisan: ['Everything I make, I would use myself.', 'Bring me materials and I will make them sing.', 'Good steel and better patience — that is the trade.'],
  researcher: ['Fascinating! Hold still — the light is perfect.', 'I am cataloguing the weave. Care to contribute?', 'Every thread tells a story. Several, usually.'],
  healer: ['Breathe. You are safe here.', 'Let me see those wounds — the wilds are unkind.', 'Rest first, questions after.'],
  innkeep: ['Room and a warm meal — the Loom provides.', 'You look like the road sat on your shoulders.', 'Fire is lit, kettle is on.'],
  station: ['Everything you need for the craft, right here.', 'The station is yours while you work.', 'Mind the tongs — they bite.'],
  traveler: ['Just passing through. You?', 'I have walked every road on the map — twice.', 'Ask me about anywhere. I have probably slept in it.'],
  factionLeader: ['You have the look of someone the Loom is watching.', 'Stand tall — the threads notice posture.', 'We do not refuse those who offer honest help.'],
};

function pick<T>(g: Gen, arr: T[]): T { return arr[g.int(0, arr.length - 1)]; }

function makeAppearance(g: Gen): Appearance {
  return {
    skin: pick(g, SKINS),
    hair: { style: pick(g, HAIRS), color: pick(g, HAIR_COLORS) },
    outfit: { style: pick(g, OUTFITS), color: pick(g, OUTFIT_COLORS) },
    accent: pick(g, ACCENTS),
    build: pick(g, BUILDS),
    eyes: pick(g, ['#3a2f24', '#2e4a5a', '#4a5a3a', '#5a3a2e', '#3a3a4a', '#6a5a3a']),
  };
}

const VILLAGER_JOBS = ['farmer', 'fisher', 'gatherer', 'weaver', 'miner', 'baker', 'carpenter',
  'herbalist', 'storyteller', 'courier', 'stablehand', 'launderer', 'gardener', 'painter', 'fiddlemaker'];

const ARTISAN_JOBS = ['blacksmith', 'tailor', 'cooper', 'fletcher', 'jeweller', 'potter', 'scribe', 'carver'];
const RESEARCHER_JOBS = ['archivist', 'field researcher', 'rune scholar', 'history keeper', 'mapmaker'];
const GUARD_JOBS = ['gate watch', 'path warden', 'ranger', 'escort', 'night watch'];
const TRAINER_JOBS = ['sparring master', 'trail trainer', 'arena keeper', 'scout captain'];

export function buildCharacters(
  seed: number = MASTER_SEED,
  world: WorldDef,
  shops: ShopDef[],
  encounters: EncounterTable[],
): CharacterDef[] {
  const g = new Gen(subSeed(seed, 'characters'));
  const ids = new IdPool();
  const usedNames = new Set<string>();
  const out: CharacterDef[] = [];
  const usedAppearance = new Set<string>();

  const freshAppearance = (): Appearance => {
    for (let i = 0; i < 30; i++) {
      const a = makeAppearance(g);
      const key = JSON.stringify(a);
      if (!usedAppearance.has(key)) { usedAppearance.add(key); return a; }
    }
    const a = makeAppearance(g);
    usedAppearance.add(JSON.stringify(a));
    return a;
  };

  const personality = (): { primary: PersonalityTrait; secondary: PersonalityTrait; quirk: string } => {
    const traits: PersonalityTrait[] = ['brave', 'cautious', 'curious', 'grumpy', 'cheerful', 'shy', 'proud', 'kind', 'sly', 'earnest', 'dreamy', 'blunt', 'gentle', 'competitive', 'mysterious', 'stubborn'];
    const a = pick(g, traits);
    let b = pick(g, traits);
    while (b === a) b = pick(g, traits);
    return { primary: a, secondary: b, quirk: pick(g, QUIRKS) };
  };

  const trainerLevel = (tier: number): number => clamp(4 + tier * 7 + g.int(-2, 3), 4, 55);

  const trainerTeam = (biomeId: string, level: number): { species: string; level: number }[] => {
    const table = encounters.find((t) => t.id === biomeId) ?? encounters[0];
    const pool = table ? table.thicket.filter((e) => e.minLevel <= level + 6 && e.weight >= 5) : [];
    const team: { species: string; level: number }[] = [];
    const used = new Set<string>();
    for (let i = 0; i < 3 && pool.length > 0; i++) {
      const e = pool[g.int(0, pool.length - 1)];
      if (used.has(e.species)) continue;
      used.add(e.species);
      team.push({ species: e.species, level: level + g.int(-1, 1) });
    }
    if (team.length === 0 && table && table.thicket.length > 0) {
      const e = table.thicket[g.int(0, table.thicket.length - 1)];
      team.push({ species: e.species, level });
    }
    return team;
  };

  /* ---------------------- fixed story cast --------------------------- */
  const storySpecs: { id: string; name: string; role: CharacterDef['role']; profession: string; town: string; personality: { primary: PersonalityTrait; secondary: PersonalityTrait; quirk: string }; relationship?: CharacterDef['relationship']; greeting: string }[] = [
    { id: 'ch_story_reeve', name: 'Mara Reave', role: 'factionLeader', profession: 'Captain of the Loomwardens', town: 'loomreach', personality: { primary: 'earnest', secondary: 'blunt', quirk: 'rehearses speeches to seagulls' }, greeting: 'The Loom does not wait, and neither should you. Walk with me.' },
    { id: 'ch_story_wren', name: 'Wren Ashvale', role: 'traveler', profession: 'Wandering weaver', town: 'loomreach', personality: { primary: 'competitive', secondary: 'cheerful', quirk: 'wins arguments with timing' }, relationship: { type: 'rival', ch2: 'ch_story_captain' }, greeting: 'You again! Good — I was worried the road would get boring.' },
    { id: 'ch_story_keeper', name: 'Old Thessaly', role: 'researcher', profession: 'Loomkeeper', town: 'loomreach', personality: { primary: 'mysterious', secondary: 'kind', quirk: 'never finishes a story on purpose' }, greeting: 'Ah — a fresh thread. Sit. The seals will keep.' },
    { id: 'ch_story_captain', name: 'Bram Ironsong', role: 'guard', profession: 'Watch Captain', town: 'loomreach', personality: { primary: 'proud', secondary: 'blunt', quirk: 'inspects everyone’s posture' }, relationship: { type: 'rival', ch2: 'ch_story_wren' }, greeting: 'Stand straight. Now — show me you can hold a line.' },
    { id: 'ch_story_verdant', name: 'Sylva Rootcaller', role: 'factionLeader', profession: 'Voice of the Verdant Concord', town: 'thornhaven', personality: { primary: 'gentle', secondary: 'stubborn', quirk: 'apologizes before duels' }, greeting: 'The grove decides who is worthy. I merely ask it politely.' },
    { id: 'ch_story_iron', name: 'Halvard Clank', role: 'factionLeader', profession: 'Foreman of the Iron Synod', town: 'giltmarch', personality: { primary: 'grumpy', secondary: 'earnest', quirk: 'greets people with torque readings' }, greeting: 'Steel does not care about excuses. Bring me your best and we will talk.' },
    { id: 'ch_story_aether', name: 'Nim of the Long Sky', role: 'factionLeader', profession: 'Chair of the Aether Collegium', town: 'craghold', personality: { primary: 'dreamy', secondary: 'curious', quirk: 'forgets their own questions' }, greeting: 'Oh! A visitor. Do you see the way the light frays here? No? Hold still.' },
    { id: 'ch_story_frayhand', name: 'The Frayhand', role: 'factionLeader', profession: 'Voice of the Unravelers', town: 'starfall', personality: { primary: 'mysterious', secondary: 'sly', quirk: 'smiles at torn things' }, greeting: 'You stitched your way all this way to stop me? How charming.' },
    { id: 'ch_story_harbor', name: 'Petra Marline', role: 'merchant', profession: 'Harbormaster & provisioner', town: 'brackwater', personality: { primary: 'cheerful', secondary: 'sly', quirk: 'barter-dances with sea shanties' }, greeting: 'Trade, tales, or tide-times — I sell all three.' },
    { id: 'ch_story_guildmaster', name: 'Zephie Dustwhistle', role: 'factionLeader', profession: 'Guildmaster of the Sandstriders', town: 'emberfall', personality: { primary: 'playful', secondary: 'brave', quirk: 'races every stranger to the dunes' }, greeting: 'If you can keep up with the guild, you can keep up with me.' },
  ];

  for (const spec of storySpecs) {
    const appearance = freshAppearance();
    out.push({
      id: spec.id,
      name: spec.name,
      town: spec.town,
      profession: spec.profession,
      role: spec.role,
      personality: spec.personality,
      greeting: spec.greeting,
      idle: ['The weave holds... for now.', 'You feel that? The threads hum louder near the seals.', 'Keep your line tidy out there.'],
      farewell: ['Walk straight and the wilds will respect you.', 'Come back when the seals sing.', 'The road remembers careful feet.'],
      appearance,
      relationship: spec.relationship,
      lore: `${spec.profession} of the age of fraying. ${spec.personality.quirk.replace(/^./, (c) => c.toUpperCase())}.`,
    });
  }

  /* ---------------------- generated townsfolk ------------------------ */
  const shopsByTown = new Map<string, ShopDef[]>();
  for (const sh of shops) {
    const arr = shopsByTown.get(sh.town) ?? [];
    arr.push(sh);
    shopsByTown.set(sh.town, arr);
  }

  const townCount = (t: TownDef): number =>
    t.tier === 4 ? 100 : t.tier === 3 ? 100 : t.tier === 2 ? 115 : t.id === 'loomreach' ? 205 : 135;

  for (const town of world.towns) {
    const biomeId = town.biome ?? 'meadow';
    const townShops = shopsByTown.get(town.id) ?? [];
    const target = Math.max(20, townCount(town) - 0); // story cast counted separately when in this town
    const storyHere = storySpecs.filter((s) => s.town === town.id).length;

    // role layout for this town
    const layout: CharacterDef['role'][] = [];
    for (const sh of townShops) layout.push('merchant');
    const guards = clamp(2 + town.tier, 2, 5);
    for (let i = 0; i < guards; i++) layout.push('guard');
    const trainers = clamp(3 + town.tier, 3, 7);
    for (let i = 0; i < trainers; i++) layout.push('trainer');
    const questGivers = clamp(4 + town.tier, 4, 8);
    for (let i = 0; i < questGivers; i++) layout.push('questGiver');
    const artisans = clamp(2 + Math.floor(town.tier / 2), 2, 4);
    for (let i = 0; i < artisans; i++) layout.push('artisan');
    layout.push('researcher');
    layout.push('healer', 'innkeep');
    if (town.stations.some((s) => s.kind === 'forge' || s.kind === 'alchemyTable' || s.kind === 'loom')) layout.push('station');
    if (g.chance(0.3)) layout.push('traveler');

    const filler = target - storyHere - layout.length;
    for (let i = 0; i < filler; i++) layout.push('villager');

    let merchantIdx = 0;
    const seenNames = new Set<string>();

    for (let i = 0; i < layout.length; i++) {
      const role = layout[i];
      let name = makeCharacterName(g, usedNames);
      // rare name collision across towns (pool is large but be safe)
      while (seenNames.has(name)) name = makeCharacterName(g, usedNames);
      seenNames.add(name);

      const p = personality();
      let profession: string;
      switch (role) {
        case 'merchant': {
          const kinds = townShops[merchantIdx]?.kinds ?? ['general'];
          merchantIdx++;
          profession = kinds.includes('weapon') ? 'weaponsmith'
            : kinds.includes('armor') ? 'armourer'
            : kinds.includes('sigil') ? 'sigil broker'
            : kinds.includes('consumable') ? 'apothecarist' : 'shopkeeper';
          break;
        }
        case 'guard': profession = pick(g, GUARD_JOBS); break;
        case 'trainer': profession = pick(g, TRAINER_JOBS); break;
        case 'artisan': profession = pick(g, ARTISAN_JOBS); break;
        case 'researcher': profession = pick(g, RESEARCHER_JOBS); break;
        case 'healer': profession = 'healer'; break;
        case 'innkeep': profession = 'innkeep'; break;
        case 'station': profession = 'station keeper'; break;
        case 'questGiver': profession = pick(g, VILLAGER_JOBS); break;
        case 'traveler': profession = 'traveller'; break;
        default: profession = pick(g, VILLAGER_JOBS);
      }

      const ch: CharacterDef = {
        id: ids.claim(`ch_${slugify(name)}_${i}`),
        name, town: town.id, profession, role,
        personality: p,
        greeting: pick(g, GREETINGS[role]),
        idle: [pick(g, QUIRKS).replace(/^./, (c) => c.toUpperCase()) + '... where was I?'],
        farewell: pick(g, [['Until the threads cross again.', 'Safe roads.', 'Mind the weather.', 'Come back rich in stories.']]),
        appearance: freshAppearance(),
        lore: `A ${profession} in ${town.name} who ${p.quirk}.`,
      };

      if (role === 'merchant') {
        const sh = townShops[merchantIdx - 1];
        if (sh) ch.shopId = sh.id;
      }
      if (role === 'trainer') {
        const level = trainerLevel(town.tier);
        ch.trainer = { team: trainerTeam(biomeId, level), level };
        ch.dialogue = { accept: 'You want a round? Good — my team is rested.', win: 'Well threaded. You fight with style.', lose: 'Ha! Back to the training post for me.' };
      }

      out.push(ch);
    }

    // relationships inside town: partners & siblings & mentor links
    const townsFolk = out.filter((c) => c.town === town.id && c.relationship === undefined);
    for (let i = 0; i < townsFolk.length; i++) {
      const a = townsFolk[i];
      const roll = g.float();
      if (roll < 0.10 && i + 1 < townsFolk.length) {
        const b = townsFolk[i + 1];
        a.relationship = { type: 'partner', ch2: b.id };
        b.relationship = { type: 'partner', ch2: a.id };
      } else if (roll < 0.18 && i + 3 < townsFolk.length) {
        const b = townsFolk[i + 2];
        a.relationship = { type: 'sibling', ch2: b.id };
        b.relationship = { type: 'sibling', ch2: a.id };
      }
    }
    const townTrainers = out.filter((c) => c.town === town.id && c.role === 'trainer');
    if (townTrainers.length > 0 && g.chance(0.6)) {
      const mentee = townsFolk.find((c) => c.role === 'questGiver' || c.role === 'villager');
      if (mentee) mentee.relationship = { type: 'mentor', ch2: townTrainers[0].id };
    }
  }

  return out;
}
