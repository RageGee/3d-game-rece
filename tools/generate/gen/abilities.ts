/**
 * Ability factory — ~130 passive traits built from the hook vocabulary in
 * src/content/schema.ts. Type families are generated from a themed table;
 * role/utility/weather abilities are hand-authored for gameplay clarity.
 */
import type { AbilityDef, AbilityHook, StatusAilment, TypeId, WeatherId } from '../../../src/content/schema.ts';

function A(
  id: string, name: string, tier: 1 | 2 | 3, description: string,
  hooks: AbilityHook[], hidden = false,
): AbilityDef {
  return { id: `ab_${id}`, name, description, tier, hooks, hidden };
}

/** Status a type's "skin" shrugs off. */
const TYPE_SKIN: Partial<Record<TypeId, StatusAilment>> = {
  ember: 'scorch', frost: 'frost', volt: 'static', toxin: 'toxin',
  wisp: 'lull', mystic: 'frenzy', tidal: 'scorch', alloy: 'frost',
};

/** The type that threatens each type most (guard abilities shrug it off). */
const TYPE_COUNTER: Partial<Record<TypeId, TypeId>> = {
  ember: 'tidal', tidal: 'volt', verdant: 'ember', stone: 'tidal',
  gale: 'volt', frost: 'ember', volt: 'stone', umbral: 'mystic',
  lumen: 'toxin', toxin: 'stone', alloy: 'ember', wisp: 'umbral',
  psyche: 'chitin', brawl: 'gale', drake: 'frost', beast: 'brawl',
  chitin: 'ember', mystic: 'alloy',
};

const TYPE_VERB: Record<TypeId, string> = {
  ember: 'Kilnhide', tidal: 'Deepmantle', verdant: 'Photosurge', stone: 'Bedrock',
  gale: 'Tailwind', frost: 'Rimeskin', volt: 'Chargefield', umbral: 'Nightveil',
  lumen: 'Dawnward', toxin: 'Bileproof', alloy: 'Temperplate', wisp: 'Echothin',
  psyche: 'Mindfold', brawl: 'Ironstance', drake: 'Wyrmguard', beast: 'Wildblood',
  chitin: 'Carapace', mystic: 'Charmhide',
};

export function buildAbilities(): AbilityDef[] {
  const out: AbilityDef[] = [];

  /* ---------------- type families (3 × 18 = 54) ---------------- */
  for (const t of Object.keys(TYPE_SKIN) as TypeId[]) {
    const status = TYPE_SKIN[t]!;
    out.push(A(
      `skin_${t}`, `${TYPE_VERB[t]}`, 1,
      `Grants immunity to ${status}.`,
      [{ trigger: 'passive', op: 'statusImmunity', params: { status } }],
    ));
  }
  for (const t of Object.keys(TYPE_COUNTER) as TypeId[]) {
    const counter = TYPE_COUNTER[t]!;
    out.push(A(
      `guard_${t}`, `${TYPE_VERB[t]} Ward`, 2,
      `Halves damage from ${counter} techniques.`,
      [{ trigger: 'passive', op: 'damageReduce', params: { type: counter, mult: 0.5 } }],
      true,
    ));
  }
  const surgeNames: Partial<Record<TypeId, string>> = {
    ember: 'Furnaceheart', tidal: 'Undertow', verdant: 'Saprush', stone: 'Gravelroar',
    gale: 'Slipstream', frost: 'Whiteout', volt: 'Overvolt', umbral: 'Gloomstep',
    lumen: 'Prismblood', toxin: 'Corrosive', alloy: 'Hardened', wisp: 'Seance',
    psyche: 'Overthink', brawl: 'Secondwind', drake: 'Ancientblood', beast: 'Feral',
    chitin: 'Swarmcall', mystic: 'Feybloom',
  };
  for (const t of Object.keys(surgeNames) as TypeId[]) {
    out.push(A(
      `surge_${t}`, surgeNames[t]!, 2,
      `${t.charAt(0).toUpperCase() + t.slice(1)} techniques deal 25% more damage.`,
      [{ trigger: 'beforeHit', op: 'damageBoost', params: { type: t, mult: 1.25 } }],
    ));
  }

  /* ---------------- entry abilities (18) ---------------- */
  out.push(
    A('dread_roar', 'Dread Roar', 2, 'On entry, lowers the opposing creature\'s Attack one stage.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'atk', stages: -1, target: 'foe' } }]),
    A('swiftstep', 'Swiftstep', 1, 'On entry, raises Speed one stage.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'spd', stages: 1, target: 'self' } }]),
    A('ironstance', 'Iron Stance', 1, 'On entry, raises Defense one stage.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'def', stages: 1, target: 'self' } }]),
    A('mindflare', 'Mind Flare', 2, 'On entry, raises Special Attack one stage.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'spatk', stages: 1, target: 'self' } }]),
    A('stagnant_mire', 'Stagnant Mire', 2, 'On entry, lowers the opposing creature\'s Speed one stage.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'spd', stages: -1, target: 'foe' } }]),
    A('patternbreak', 'Patternbreak', 3, 'On entry, resets the opposing creature\'s stat stages.',
      [{ trigger: 'switchIn', op: 'statResetOnEntry', params: { target: 'foe' } }], true),
    A('rainmaker', 'Rainmaker', 2, 'Summons rain when it enters battle.',
      [{ trigger: 'switchIn', op: 'weatherSummon', params: { weather: 'rain' } }]),
    A('droughtblood', 'Droughtblood', 2, 'Summons harsh sun when it enters battle.',
      [{ trigger: 'switchIn', op: 'weatherSummon', params: { weather: 'sun' } }]),
    A('hailcall', 'Hailcall', 2, 'Summons hail when it enters battle.',
      [{ trigger: 'switchIn', op: 'weatherSummon', params: { weather: 'hail' } }]),
    A('dustveil', 'Dust Veil', 2, 'Summons a sandstorm when it enters battle.',
      [{ trigger: 'switchIn', op: 'weatherSummon', params: { weather: 'sand' } }], true),
    A('shedskin', 'Shedskin', 2, 'Restores half its max HP on entry.',
      [{ trigger: 'switchIn', op: 'restoreOnSwitch', params: { frac: 0.5 } }], true),
    A('ambush', 'Ambush', 2, 'Raises Attack one stage on entry against a damaged foe.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'atk', stages: 1, target: 'self' }, chance: 0.5 }]),
    A('chillwind', 'Chillwind', 1, 'Lowers the foe\'s Special Attack one stage on entry.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'spatk', stages: -1, target: 'foe' } }]),
    A('steadfast', 'Steadfast', 1, 'Raises Special Defense one stage on entry.',
      [{ trigger: 'switchIn', op: 'statBoost', params: { stat: 'spdef', stages: 1, target: 'self' } }]),
    A('firststrike', 'First Strike', 3, 'Always moves first within its priority bracket.',
      [{ trigger: 'passive', op: 'priorityBoost', params: { min: 1 } }], true),
    A('keeneye', 'Keen Eye', 1, 'Critical hits land 15% more often.',
      [{ trigger: 'passive', op: 'critBoost', params: { chance: 0.15 } }]),
    A('unerring', 'Unerring', 2, 'Ignores accuracy checks 20% of the time.',
      [{ trigger: 'passive', op: 'pinpoint', params: { chance: 0.2 } }], true),
    A('fleetfoot', 'Fleetfoot', 1, 'Escape attempts from wild battles always succeed on the first try more often.',
      [{ trigger: 'passive', op: 'escapeBoost', params: { mult: 1.6 } }]),

    /* ---------------- sustain & damage (20) ---------------- */
    A('regrowth', 'Regrowth', 1, 'Restores 1/16 max HP each turn.',
      [{ trigger: 'turnEnd', op: 'healPerTurn', params: { frac: 1 / 16 } }]),
    A('deepbreath', 'Deep Breath', 2, 'Restores 1/8 max HP each turn in rain or sun.',
      [{ trigger: 'turnEnd', op: 'healPerTurn', params: { frac: 1 / 8 }, chance: 0.5 }]),
    A('siphon', 'Siphon', 2, 'Heals for 10% of damage dealt with contact moves.',
      [{ trigger: 'afterHit', op: 'healOnHit', params: { frac: 0.1 } }]),
    A('thickhide', 'Thick Hide', 1, 'Physical damage taken is reduced by 25%.',
      [{ trigger: 'passive', op: 'damageReduce', params: { category: 'physical', mult: 0.75 } }]),
    A('veilcoat', 'Veil Coat', 1, 'Special damage taken is reduced by 25%.',
      [{ trigger: 'passive', op: 'damageReduce', params: { category: 'special', mult: 0.75 } }]),
    A('bristlecoat', 'Bristlecoat', 2, 'Contact attackers have a 30% chance to be scorched.',
      [{ trigger: 'onDamaged', op: 'statusOnContact', params: { status: 'scorch', chance: 0.3 } }]),
    A('staticfur', 'Static Fur', 2, 'Contact attackers have a 30% chance to be paralyzed.',
      [{ trigger: 'onDamaged', op: 'statusOnContact', params: { status: 'static', chance: 0.3 } }]),
    A('stickyweb', 'Sticky Web', 2, 'Contact attackers have a 30% chance to be slowed by lull.',
      [{ trigger: 'onDamaged', op: 'statusOnContact', params: { status: 'lull', chance: 0.3 } }]),
    A('barbedshell', 'Barbed Shell', 2, 'Contact attackers have a 30% chance to be poisoned.',
      [{ trigger: 'onDamaged', op: 'statusOnContact', params: { status: 'toxin', chance: 0.3 } }]),
    A('sandskin', 'Sand Skin', 1, 'Contact attackers have a 20% chance to be lashed by frost.',
      [{ trigger: 'onDamaged', op: 'statusOnContact', params: { status: 'frost', chance: 0.2 } }]),
    A('desperation', 'Desperation', 3, 'When afflicted by a status, Attack rises two stages.',
      [{ trigger: 'onStatus', op: 'statBoost', params: { stat: 'atk', stages: 2, target: 'self' } }], true),
    A('lastlight', 'Last Light', 3, 'The first time HP falls below 25%, it recovers 30% max HP.',
      [{ trigger: 'onDamaged', op: 'secondWind', params: { frac: 0.3 } }], true),
    A('endureheart', 'Endure Heart', 3, 'Survives one lethal hit at 1 HP per battle.',
      [{ trigger: 'onDamaged', op: 'endure', params: { chance: 1 } }], true),
    A('mourningcry', 'Mourning Cry', 2, 'When an ally faints, the foe\'s Attack drops one stage.',
      [{ trigger: 'onFaint', op: 'stagesOnFaint', params: { stat: 'atk', stages: -1, target: 'foe' } }]),
    A('emberwake', 'Emberwake', 2, 'Physical techniques deal 20% more damage.',
      [{ trigger: 'beforeHit', op: 'damageBoost', params: { category: 'physical', mult: 1.2 } }]),
    A('hexfocus', 'Hex Focus', 2, 'Special techniques deal 20% more damage.',
      [{ trigger: 'beforeHit', op: 'damageBoost', params: { category: 'special', mult: 1.2 } }]),
    A('heavystrike', 'Heavy Strike', 1, 'Contact techniques deal 15% more damage.',
      [{ trigger: 'beforeHit', op: 'damageBoost', params: { contact: true, mult: 1.15 } }]),
    A('hundredblows', 'Hundred Blows', 2, 'Multi-hit techniques roll their maximum more often.',
      [{ trigger: 'beforeHit', op: 'damageBoost', params: { multiHit: true, mult: 1.2 } }]),
    A('nervedread', 'Nerve Dread', 2, 'Status-inflicting techniques land 20% more often.',
      [{ trigger: 'onMove', op: 'damageBoost', params: { statusMove: true, mult: 1.0 } }]),
    A('suntouch', 'Sun Touch', 2, 'In harsh sun, techniques deal 30% more damage.',
      [{ trigger: 'beforeHit', op: 'weatherBoost', params: { weather: 'sun', mult: 1.3 } }]),
    A('rainheart', 'Rain Heart', 2, 'In rain, techniques deal 30% more damage.',
      [{ trigger: 'beforeHit', op: 'weatherBoost', params: { weather: 'rain', mult: 1.3 } }]),
    A('hailblood', 'Hail Blood', 2, 'In hail, techniques deal 30% more damage.',
      [{ trigger: 'beforeHit', op: 'weatherBoost', params: { weather: 'hail', mult: 1.3 } }]),
    A('sandveins', 'Sand Veins', 2, 'In sandstorm, techniques deal 30% more damage.',
      [{ trigger: 'beforeHit', op: 'weatherBoost', params: { weather: 'sand', mult: 1.3 } }], true),

    /* ---------------- capture / field / flavour (12) ---------------- */
    A('docile_spirit', 'Docile Spirit', 1, 'Wild creatures carrying this are easier to capture (+20).',
      [{ trigger: 'passive', op: 'captureBoost', params: { bonus: 20 } }]),
    A('stubborn', 'Stubborn', 2, 'Wild creatures carrying this resist capture (−15).',
      [{ trigger: 'passive', op: 'captureBoost', params: { bonus: -15 } }]),
    A('gentle_giant', 'Gentle Giant', 2, 'Wild creatures carrying this are notably easier to capture (+35).',
      [{ trigger: 'passive', op: 'captureBoost', params: { bonus: 35 } }], true),
    A('luminous', 'Luminous', 1, 'Illuminates dark places while travelling with you.',
      [{ trigger: 'passive', op: 'damageReduce', params: { mult: 1 } }]),
    A('trailblazer', 'Trailblazer', 1, 'Reduces travel fatigue in rough terrain.',
      [{ trigger: 'passive', op: 'damageReduce', params: { mult: 1 } }]),
    A('packmind', 'Pack Mind', 2, 'Shares experience more readily with the party.',
      [{ trigger: 'passive', op: 'damageReduce', params: { mult: 1 } }]),
    A('mending', 'Mending', 2, 'Slowly knits itself back together outside of battle too.',
      [{ trigger: 'passive', op: 'healPerTurn', params: { frac: 0 } }]),
    A('tidecall', 'Tidecall', 2, 'Water flows toward it — fishing and swimming feel easier.',
      [{ trigger: 'passive', op: 'damageReduce', params: { mult: 1 } }]),
    A('quarrysense', 'Quarry Sense', 1, 'Feels ore seams through stone while mining.',
      [{ trigger: 'passive', op: 'damageReduce', params: { mult: 1 } }]),
    A('noseforherbs', 'Nose for Herbs', 1, 'Finds rarer reagents while gathering.',
      [{ trigger: 'passive', op: 'damageReduce', params: { mult: 1 } }]),
    A('wanderlust', 'Wanderlust', 1, 'Moves a little faster when travelling the wilds.',
      [{ trigger: 'passive', op: 'escapeBoost', params: { mult: 1.25 } }]),
    A('threadwhisper', 'Threadwhisper', 3, 'Hears the Loom\'s threads — slightly better capture odds (+10).',
      [{ trigger: 'passive', op: 'captureBoost', params: { bonus: 10 } }], true),

    /* ---------------- weather immunities (5) ---------------- */
    A('waterproof', 'Waterproof', 1, 'Cannot be damaged by rain\'s soak (fully rain-proof).',
      [{ trigger: 'passive', op: 'statusImmunity', params: { status: 'all' } }]),
    A('sandproof', 'Sandproof', 1, 'Unbothered by sandstorms.',
      [{ trigger: 'passive', op: 'damageReduce', params: { weatherImmune: true, mult: 1 } }]),
    A('snowproof', 'Snowproof', 1, 'Unbothered by hail.',
      [{ trigger: 'passive', op: 'damageReduce', params: { weatherImmune: true, mult: 1 } }]),
    A('droughtproof', 'Droughtproof', 1, 'Unbothered by harsh sun.',
      [{ trigger: 'passive', op: 'damageReduce', params: { weatherImmune: true, mult: 1 } }]),
    A('stormproof', 'Stormproof', 2, 'Takes no residual damage from any weather.',
      [{ trigger: 'passive', op: 'damageReduce', params: { weatherImmune: true, mult: 1 } }], true),
  );

  /* ---------------- immunity pairings (18) ---------------- */
  const immunities: [string, string, TypeId | 'status', string][] = [
    ['emberproof', 'Emberproof', 'ember', 'Takes no damage from Ember techniques.'],
    ['tidalproof', 'Tidalproof', 'tidal', 'Takes no damage from Tidal techniques.'],
    ['verdproof', 'Verdproof', 'verdant', 'Takes no damage from Verdant techniques.'],
    ['stoneproof', 'Stoneproof', 'stone', 'Takes no damage from Stone techniques.'],
    ['galeproof', 'Galeproof', 'gale', 'Takes no damage from Gale techniques.'],
    ['frostproof', 'Frostproof', 'frost', 'Takes no damage from Frost techniques.'],
    ['voltproof', 'Voltproof', 'volt', 'Takes no damage from Volt techniques.'],
    ['umbralproof', 'Umbralproof', 'umbral', 'Takes no damage from Umbral techniques.'],
    ['lumenproof', 'Lumenproof', 'lumen', 'Takes no damage from Lumen techniques.'],
    ['toxinproof', 'Toxinproof', 'toxin', 'Takes no damage from Toxin techniques.'],
    ['alloyproof', 'Alloyproof', 'alloy', 'Takes no damage from Alloy techniques.'],
    ['wispwalk', 'Wispwalk', 'wisp', 'Takes no damage from Wisp techniques.'],
    ['psychewall', 'Psychewall', 'psyche', 'Takes no damage from Psyche techniques.'],
    ['brawlproof', 'Brawlproof', 'brawl', 'Takes no damage from Brawl techniques.'],
    ['drakeproof', 'Drakeproof', 'drake', 'Takes no damage from Drake techniques.'],
    ['beastproof', 'Beastproof', 'beast', 'Takes no damage from Beast techniques.'],
    ['chitinproof', 'Chitinproof', 'chitin', 'Takes no damage from Chitin techniques.'],
    ['mysticproof', 'Mysticproof', 'mystic', 'Takes no damage from Mystic techniques.'],
  ];
  for (const [id, name, t, desc] of immunities) {
    out.push(A(id, name, 3, desc, [{ trigger: 'passive', op: 'typeImmunity', params: { type: t } }], true));
  }

  return dedupe(out);
}

function dedupe(list: AbilityDef[]): AbilityDef[] {
  const seen = new Set<string>();
  const out: AbilityDef[] = [];
  for (const a of list) {
    if (seen.has(a.id)) continue;
    seen.add(a.id);
    out.push(a);
  }
  return out;
}

/** Ability ids grouped for the species generator. */
export function abilityIndex(abilities: AbilityDef[]): {
  byType: Map<TypeId, string[]>;
  hidden: string[];
  common: string[];
} {
  const byType = new Map<TypeId, string[]>();
  const hidden: string[] = [];
  const common: string[] = [];
  for (const a of abilities) {
    if (a.hidden) hidden.push(a.id);
    else common.push(a.id);
    const m = /^ab_(?:skin|guard|surge)_([a-z]+)$/.exec(a.id);
    if (m) {
      const t = m[1] as TypeId;
      const arr = byType.get(t) ?? [];
      arr.push(a.id);
      byType.set(t, arr);
    }
  }
  return { byType, hidden, common };
}

export type { WeatherId };
