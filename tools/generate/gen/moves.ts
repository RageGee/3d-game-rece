/**
 * Move factory — ~270 techniques across the 18 types plus signature and field
 * moves. Each type gets a kit of slots (basic/mid/strong × physical & special,
 * priority, multi-hit, drain, status, utility) with themed names and effects.
 */
import type { MoveDef, MoveEffect, StatusAilment, TypeId, WeatherId } from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED, slugify, IdPool } from '../lib/util.ts';

type Cat = 'physical' | 'special' | 'status';

interface SlotSpec {
  id: string;
  cat: Cat;
  power: number;
  acc: number;
  pp: number;
  priority?: number;
  effects: MoveEffect[];
  target?: MoveDef['target'];
  contact?: boolean;
  desc: string;
}

const STATUS_OF: Partial<Record<TypeId, StatusAilment>> = {
  ember: 'scorch', volt: 'static', toxin: 'toxin', frost: 'frost',
  wisp: 'lull', psyche: 'frenzy', mystic: 'frenzy', verdant: 'toxin',
  umbral: 'lull', chitin: 'toxin',
};

const PREFIX: Record<TypeId, string[]> = {
  ember: ['Cinder', 'Ash', 'Pyre', 'Scorch', 'Kiln', 'Magma', 'Blaze', 'Char'],
  tidal: ['Tide', 'Brine', 'Undertow', 'Mist', 'Riptide', 'Geyser', 'Foam', 'Drown'],
  verdant: ['Thorn', 'Vine', 'Root', 'Spore', 'Bloom', 'Bramble', 'Sap', 'Fern'],
  stone: ['Boulder', 'Gravel', 'Mesa', 'Quarry', 'Slate', 'Cobble', 'Ridge', 'Fault'],
  gale: ['Gust', 'Zephyr', 'Cyclone', 'Dart', 'Tempest', 'Feather', 'Sky', 'Wind'],
  frost: ['Rime', 'Frost', 'Ice', 'Snow', 'Glacier', 'Winter', 'Shiver', 'Flake'],
  volt: ['Volt', 'Spark', 'Arc', 'Jolt', 'Static', 'Surge', 'Bolt', 'Flash'],
  umbral: ['Shade', 'Night', 'Gloom', 'Dusk', 'Murk', 'Eclipse', 'Hollow', 'Sneak'],
  lumen: ['Ray', 'Dawn', 'Halo', 'Gleam', 'Radiant', 'Beacon', 'Aurora', 'Prism'],
  toxin: ['Venom', 'Toxin', 'Acid', 'Miasma', 'Bile', 'Ichor', 'Rot', 'Plague'],
  alloy: ['Iron', 'Steel', 'Alloy', 'Blade', 'Anvil', 'Rivet', 'Chrome', 'Saber'],
  wisp: ['Wisp', 'Spectre', 'Echo', 'Veil', 'Phantom', 'Murmur', 'Omen', 'Revenant'],
  psyche: ['Psyche', 'Mind', 'Dream', 'Thought', 'Vision', 'Neural', 'Oracle', 'Mirage'],
  brawl: ['Brawl', 'Fist', 'Hammer', 'Uppercut', 'Grapple', 'Kick', 'Rush', 'Slam'],
  drake: ['Drake', 'Wyrm', 'Scale', 'Talon', 'Roar', 'Breath', 'Coil', 'Ancient'],
  beast: ['Wild', 'Fang', 'Claw', 'Pounce', 'Stampede', 'Horn', 'Tusk', 'Rend'],
  chitin: ['Chitin', 'Mandible', 'Sting', 'Hive', 'Swarm', 'Pincer', 'Skitter', 'Burrow'],
  mystic: ['Fey', 'Charm', 'Glamour', 'Twinkle', 'Ribbon', 'Sprite', 'Glimmer', 'Reverie'],
};

const SUFFIX = ['Jab', 'Rush', 'Wave', 'Burst', 'Slash', 'Fang', 'Coil', 'Break', 'Lance', 'Ray',
  'Grip', 'Toss', 'Charge', 'Howl', 'Pulse', 'Edge', 'Spin', 'Crash', 'Chant', 'Snare'];

/** Types whose strong physical/special split differs — mixed types get both. */
function kitFor(type: TypeId): SlotSpec[] {
  const st = STATUS_OF[type];
  const slots: SlotSpec[] = [
    { id: 'basic_p', cat: 'physical', power: 40, acc: 100, pp: 35, effects: [{ op: 'damage' }], contact: true, desc: 'A dependable physical strike.' },
    { id: 'basic_s', cat: 'special', power: 40, acc: 100, pp: 35, effects: [{ op: 'damage' }], desc: 'A dependable special strike.' },
    { id: 'mid_p', cat: 'physical', power: 65, acc: 100, pp: 20, effects: [{ op: 'damage' }], contact: true, desc: 'A solid physical attack.' },
    { id: 'mid_s', cat: 'special', power: 65, acc: 100, pp: 20, effects: [{ op: 'damage' }], desc: 'A solid special attack.' },
    { id: 'strong_p', cat: 'physical', power: 95, acc: 90, pp: 10, effects: [{ op: 'damage' }], contact: true, desc: 'A heavy physical blow — hard to land.' },
    { id: 'strong_s', cat: 'special', power: 95, acc: 90, pp: 10, effects: [{ op: 'damage' }], desc: 'A devastating special blast — hard to land.' },
    { id: 'priority', cat: 'physical', power: 45, acc: 100, pp: 20, priority: 1, effects: [{ op: 'damage' }], contact: true, desc: 'Strikes before almost anything else.' },
    { id: 'multihit', cat: 'physical', power: 20, acc: 95, pp: 20, effects: [{ op: 'damage' }, { op: 'multiHit', min: 2, max: 5 }], contact: true, desc: 'Hits 2 to 5 times in succession.' },
    { id: 'drain', cat: 'special', power: 60, acc: 100, pp: 10, effects: [{ op: 'damage' }, { op: 'drain', frac: 0.5 }], desc: 'Drains half the damage dealt as HP.' },
    { id: 'flinch', cat: 'physical', power: 60, acc: 95, pp: 15, effects: [{ op: 'damage' }, { op: 'flinch', chance: 0.2 }], contact: true, desc: 'A staggering blow — 20% chance to flinch.' },
    { id: 'highcrit', cat: 'physical', power: 50, acc: 100, pp: 15, effects: [{ op: 'damage' }, { op: 'critRate', stages: 1, target: 'self' }], contact: true, desc: 'A precise strike with a high critical rate.' },
    { id: 'boost', cat: 'status', power: 0, acc: 0, pp: 15, effects: [{ op: 'boost', stat: type === 'brawl' || type === 'stone' || type === 'alloy' ? 'atk' : 'spatk', stages: 2, target: 'self' }], target: 'self', desc: 'Sharply raises the user\'s attacking stat.' },
    { id: 'drop', cat: 'status', power: 0, acc: 95, pp: 20, effects: [{ op: 'boost', stat: type === 'gale' || type === 'volt' || type === 'psyche' ? 'spd' : 'def', stages: -1, target: 'foe' }], desc: 'Lowers the target\'s stat.' },
  ];
  if (st) {
    slots.push({
      id: 'status_dmg', cat: 'physical', power: 55, acc: 95, pp: 15,
      effects: [{ op: 'damage' }, { op: 'applyStatus', status: st, chance: 0.25 }],
      contact: true, desc: `A vicious hit with a 25% chance to cause ${st}.`,
    });
    slots.push({
      id: 'status_only', cat: 'status', power: 0, acc: 90, pp: 15,
      effects: [{ op: 'applyStatus', status: st, chance: 1 }],
      desc: `Badly afflicts the target with ${st}.`,
    });
  } else {
    slots.push({
      id: 'recoil', cat: 'physical', power: 85, acc: 100, pp: 10,
      effects: [{ op: 'damage' }, { op: 'recoil', frac: 0.33 }],
      contact: true, desc: 'A reckless charge that hurts the user.',
    });
    slots.push({
      id: 'protect', cat: 'status', power: 0, acc: 0, pp: 8,
      effects: [{ op: 'protect' }], target: 'self',
      desc: 'Guards against all attacks this turn.',
    });
  }
  return slots;
}

/** Extra utility slots granted to certain types. */
function utilityFor(type: TypeId, g: Gen): SlotSpec[] {
  const extras: SlotSpec[] = [];
  if (type === 'ember') extras.push(weatherSlot('sun', 'Harsh sunlight beats down for five turns.'));
  if (type === 'tidal') extras.push(weatherSlot('rain', 'Heavy rain falls for five turns.'));
  if (type === 'frost') extras.push(weatherSlot('hail', 'Hail falls for five turns.'));
  if (type === 'stone') extras.push(weatherSlot('sand', 'A sandstorm rages for five turns.'));
  if (type === 'verdant' || type === 'wisp' || type === 'lumen') {
    extras.push({ id: 'heal', cat: 'status', power: 0, acc: 0, pp: 8, effects: [{ op: 'heal', frac: 0.5 }], target: 'self', desc: 'Restores half of the user\'s max HP.' });
  }
  if (type === 'gale' || type === 'beast' || type === 'chitin') {
    extras.push({ id: 'pivot', cat: 'physical', power: 60, acc: 100, pp: 15, effects: [{ op: 'damage' }, { op: 'pivot', target: 'self' }], desc: 'Strikes and lets the user switch out.' });
  }
  if (type === 'lumen' || type === 'mystic') {
    extras.push({ id: 'cleanse', cat: 'status', power: 0, acc: 0, pp: 10, effects: [{ op: 'cleanse' }], target: 'self', desc: 'Cleanses all status conditions from the user.' });
  }
  if (type === 'wisp' || type === 'psyche') {
    extras.push({ id: 'percent', cat: 'special', power: 0, acc: 95, pp: 8, effects: [{ op: 'percentDamage', frac: 0.3 }], desc: 'Drains 30% of the target\'s max HP regardless of defence.' });
  }
  if (type === 'mystic') {
    extras.push({ id: 'copy', cat: 'status', power: 0, acc: 0, pp: 10, effects: [{ op: 'copyStats' }], target: 'self', desc: 'Copies the target\'s stat changes.' });
  }
  if (type === 'umbral' || type === 'drake') {
    extras.push({ id: 'fixed', cat: 'physical', power: 0, acc: 95, pp: 10, effects: [{ op: 'fixedDamage', amount: 45 }], desc: 'Deals a flat 45 damage, ignoring defences.' });
  }
  if (type === 'brawl') {
    extras.push({ id: 'drainmax', cat: 'physical', power: 70, acc: 100, pp: 8, effects: [{ op: 'damage' }, { op: 'drainMax', frac: 0.4 }], contact: true, desc: 'Damage grows with the user\'s missing HP; half is drained.' });
  }
  if (type === 'volt' || type === 'gale') {
    extras.push({ id: 'confuse', cat: 'special', power: 50, acc: 100, pp: 15, effects: [{ op: 'damage' }, { op: 'confuse', chance: 0.3 }], desc: 'A jarring strike — 30% chance to confuse.' });
  }
  void g;
  return extras;
}

interface NamedSlot extends SlotSpec { nameOverride?: string }

function weatherSlot(w: WeatherId, desc: string): NamedSlot {
  const names: Record<WeatherId, string> = { sun: 'Highsun', rain: 'Downpour', hail: 'Whitefall', sand: 'Sandcloak', none: 'Clearsky' };
  return { id: `weather_${w}`, cat: 'status', power: 0, acc: 0, pp: 10, effects: [{ op: 'weather', weather: w }], target: 'self', desc, nameOverride: names[w] };
}

const SIGNATURES: { id: string; name: string; type: TypeId; cat: Cat; power: number; acc: number; pp: number; effects: MoveEffect[]; desc: string }[] = [
  { id: 'sig_unthread', name: 'Unthread', type: 'mystic', cat: 'special', power: 120, acc: 85, pp: 5, effects: [{ op: 'damage' }, { op: 'boost', stat: 'def', stages: -1, target: 'foe' }], desc: 'The Frayhand\'s signature: tears at form itself.' },
  { id: 'sig_loomshatter', name: 'Loomshatter', type: 'drake', cat: 'physical', power: 130, acc: 80, pp: 5, effects: [{ op: 'damage' }, { op: 'recoil', frac: 0.2 }], desc: 'A world-breaking ram that recoils hard.' },
  { id: 'sig_threadstorm', name: 'Threadstorm', type: 'gale', cat: 'special', power: 110, acc: 90, pp: 5, effects: [{ op: 'damage' }, { op: 'multiHit', min: 2, max: 3 }], desc: 'A storm of loose threads lashes 2–3 times.' },
  { id: 'sig_firstlight', name: 'First Light', type: 'lumen', cat: 'special', power: 115, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'cleanse' }], desc: 'Dawn made weapon; cleanses the user.' },
  { id: 'sig_deeproot', name: 'Deeproot Quake', type: 'verdant', cat: 'physical', power: 115, acc: 90, pp: 5, effects: [{ op: 'damage' }, { op: 'boost', stat: 'def', stages: -1, target: 'foe' }], desc: 'Roots buck the ground from below.' },
  { id: 'sig_tidegrave', name: 'Tidegrave', type: 'tidal', cat: 'special', power: 115, acc: 90, pp: 5, effects: [{ op: 'damage' }, { op: 'applyStatus', status: 'frost', chance: 0.2 }], desc: 'A drowning cold that can numb the target.' },
  { id: 'sig_emberkiss', name: 'Ember Kiss', type: 'ember', cat: 'special', power: 105, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'applyStatus', status: 'scorch', chance: 0.3 }], desc: 'A brand that often leaves the target scorched.' },
  { id: 'sig_thunderhead', name: 'Thunderhead', type: 'volt', cat: 'special', power: 125, acc: 85, pp: 5, effects: [{ op: 'damage' }, { op: 'applyStatus', status: 'static', chance: 0.2 }], desc: 'The sky drops its hammer.' },
  { id: 'sig_frostwake', name: 'Frostwake', type: 'frost', cat: 'physical', power: 110, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'applyStatus', status: 'frost', chance: 0.25 }], desc: 'A wake of ice that slows what it touches.' },
  { id: 'sig_nightparade', name: 'Night Parade', type: 'umbral', cat: 'special', power: 110, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'flinch', chance: 0.25 }], desc: 'A procession of shadows that steals courage.' },
  { id: 'sig_ironpsalm', name: 'Iron Psalm', type: 'alloy', cat: 'physical', power: 115, acc: 90, pp: 5, effects: [{ op: 'damage' }, { op: 'boost', stat: 'def', stages: 1, target: 'self' }], desc: 'A hymn hammered into armour plate.' },
  { id: 'sig_mindlance', name: 'Mind Lance', type: 'psyche', cat: 'special', power: 120, acc: 90, pp: 5, effects: [{ op: 'damage' }, { op: 'critRate', stages: 2, target: 'self' }], desc: 'A single thought, sharpened to a point.' },
  { id: 'sig_venomhymn', name: 'Venom Hymn', type: 'toxin', cat: 'special', power: 105, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'applyStatus', status: 'toxin', chance: 0.35 }], desc: 'A song that poisons those who listen.' },
  { id: 'sig_brawlquake', name: 'Quake Fist', type: 'brawl', cat: 'physical', power: 125, acc: 85, pp: 5, effects: [{ op: 'damage' }, { op: 'flinch', chance: 0.2 }], desc: 'The ground remembers this punch.' },
  { id: 'sig_starcarapace', name: 'Star Carapace', type: 'chitin', cat: 'physical', power: 110, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'boost', stat: 'def', stages: 1, target: 'self' }], desc: 'Shell etched with old constellations.' },
  { id: 'sig_wyrmhowl', name: 'Wyrm Howl', type: 'drake', cat: 'special', power: 110, acc: 95, pp: 5, effects: [{ op: 'damage' }, { op: 'boost', stat: 'atk', stages: 1, target: 'self' }], desc: 'An ancestor\'s answer to a challenge.' },
  { id: 'sig_sunglory', name: 'Sun Glory', type: 'lumen', cat: 'special', power: 120, acc: 90, pp: 5, effects: [{ op: 'weather', weather: 'sun' }, { op: 'damage' }], desc: 'Calls the sun and burns with it.' },
  { id: 'sig_riftcall', name: 'Riftcall', type: 'wisp', cat: 'special', power: 110, acc: 90, pp: 5, effects: [{ op: 'damage' }, { op: 'applyStatus', status: 'lull', chance: 0.3 }], desc: 'Opens a seam; something reaches through.' },
];

const FIELD_MOVES: { id: string; name: string; type: TypeId; power: number; desc: string }[] = [
  { id: 'field_cut', name: 'Bramble Cut', type: 'verdant', power: 60, desc: 'Slashes brambles and vines in the field. Also a usable attack.' },
  { id: 'field_smash', name: 'Sunder Smash', type: 'brawl', power: 75, desc: 'Smashes cracked boulders blocking the path. Also a usable attack.' },
  { id: 'field_gleam', name: 'Gleam', type: 'lumen', power: 55, desc: 'Lights dark places and stirs shy creatures. Also a usable attack.' },
  { id: 'field_surf', name: 'Riptide', type: 'tidal', power: 70, desc: 'Parts shallow water for crossing. Also a usable attack.' },
];

export interface MoveBundle {
  moves: MoveDef[];
  byType: Map<TypeId, string[]>;
  /** type id → slot id (basic_p, strong_s, weather_sun, …) → move id. */
  slotMap: Map<TypeId, Record<string, string>>;
  /** type id → signature move id. */
  sigByType: Map<TypeId, string>;
}

export function buildMoves(seed: number = MASTER_SEED): MoveBundle {
  const g = new Gen(subSeed(seed, 'moves'));
  const ids = new IdPool();
  const moves: MoveDef[] = [];
  const byType = new Map<TypeId, string[]>();
  const slotMap = new Map<TypeId, Record<string, string>>();
  const sigByType = new Map<TypeId, string>();
  const usedNames = new Set<string>();

  for (const type of Object.keys(PREFIX) as TypeId[]) {
    const pres = PREFIX[type];
    const slots: NamedSlot[] = [...kitFor(type), ...utilityFor(type, g)];
    let pi = g.int(0, pres.length - 1);
    for (const slot of slots) {
      // deterministic distinct name per slot
      let name = slot.nameOverride;
      if (!name) {
        let guard = 0;
        do {
          name = `${pres[pi % pres.length]} ${SUFFIX[(pi * 7 + guard * 3 + slot.id.length) % SUFFIX.length]}`;
          guard++;
        } while (usedNames.has(name) && guard < 60);
        pi += 3;
      }
      let finalName = name!;
      let dup = 2;
      while (usedNames.has(finalName)) {
        finalName = `${name} ${dup}`;
        dup++;
      }
      usedNames.add(finalName);
      const id = ids.claim(`mv_${slugify(finalName)}`);
      const move: MoveDef = {
        id,
        name: finalName,
        type,
        category: slot.cat,
        power: slot.power,
        accuracy: slot.acc,
        pp: slot.pp,
        priority: slot.priority ?? 0,
        effects: slot.effects,
        target: slot.target ?? 'foe',
        contact: slot.contact ?? false,
        description: slot.desc,
        usableField: undefined,
      };
      moves.push(move);
      const arr = byType.get(type) ?? [];
      arr.push(id);
      byType.set(type, arr);
      const slotRec = slotMap.get(type) ?? {};
      slotRec[slot.id] = id;
      slotMap.set(type, slotRec);
    }
  }

  for (const s of SIGNATURES) {
    const id = ids.claim(`mv_${s.id}`);
    moves.push({
      id, name: s.name, type: s.type, category: s.cat, power: s.power,
      accuracy: s.acc, pp: s.pp, priority: 0, effects: s.effects,
      target: 'foe', contact: s.cat === 'physical', description: s.desc,
    });
    const arr = byType.get(s.type) ?? [];
    arr.push(id);
    byType.set(s.type, arr);
    if (!sigByType.has(s.type)) sigByType.set(s.type, id);
  }

  for (const f of FIELD_MOVES) {
    const id = ids.claim(`mv_${f.id}`);
    moves.push({
      id, name: f.name, type: f.type, category: 'physical', power: f.power,
      accuracy: 100, pp: 15, priority: 0, effects: [{ op: 'damage' }],
      target: 'foe', contact: true, description: f.desc, usableField: true,
    });
    const arr = byType.get(f.type) ?? [];
    arr.push(id);
    byType.set(f.type, arr);
  }

  return { moves, byType, slotMap, sigByType };
}
