/**
 * The 18 elemental types of Aethra and their battle chart.
 *
 * Authored fresh for MYTHWEAVE (defence-first design: each type gets a
 * defensive identity — weaknesses, resistances, immunities — then the
 * offensive pairs are derived). Validation asserts completeness, pairwise
 * consistency (no cell defined twice) and matchup health per type.
 */
import type { TypeDef, TypeSystem, TypeId } from '../../../src/content/schema.ts';

const DEFS: TypeDef[] = [
  { id: 'ember',  name: 'Ember',  color: '#e25822', blurb: 'Fire and molten fury. Burns thickets and melts steel\'s resolve.' },
  { id: 'tidal',  name: 'Tidal',  color: '#3a86c8', blurb: 'Water in all its moods — mist, tide, torrent.' },
  { id: 'verdant',name: 'Verdant',color: '#4c9a3a', blurb: 'Living growth: roots, spores, chlorophyll and thorn.' },
  { id: 'stone',  name: 'Stone',  color: '#8d7b52', blurb: 'Earth, gravity and the patient weight of mountains.' },
  { id: 'gale',   name: 'Gale',   color: '#7fb8d4', blurb: 'Wind, sky and the rush of open air.' },
  { id: 'frost',  name: 'Frost',  color: '#8fd3e8', blurb: 'Ice, stillness and the hush of deep winter.' },
  { id: 'volt',   name: 'Volt',   color: '#e9c93a', blurb: 'Lightning, charge and sudden terrible speed.' },
  { id: 'umbral', name: 'Umbral', color: '#5b4b8a', blurb: 'Shadow, trickery and the things that skulk.' },
  { id: 'lumen',  name: 'Lumen',  color: '#f2e3b0', blurb: 'Radiance, truth and burning holy warmth.' },
  { id: 'toxin',  name: 'Toxin',  color: '#9b59b6', blurb: 'Venom, rot and corrosive chemistry.' },
  { id: 'alloy',  name: 'Alloy',  color: '#9aa7b4', blurb: 'Forged metal, discipline and cold resilience.' },
  { id: 'wisp',   name: 'Wisp',   color: '#6d7f9c', blurb: 'Spectres, echoes and the breath between worlds.' },
  { id: 'psyche', name: 'Psyche', color: '#d16ba5', blurb: 'Mind, dream and the unseen architecture of thought.' },
  { id: 'brawl',  name: 'Brawl',  color: '#c85c3c', blurb: 'Martial strength, grit and unstoppable momentum.' },
  { id: 'drake',  name: 'Drake',  color: '#5d6fd4', blurb: 'Ancient wyrm-blood and primal domination.' },
  { id: 'beast',  name: 'Beast',  color: '#b09c85', blurb: 'Untyped wildness: fang, claw and sinew.' },
  { id: 'chitin', name: 'Chitin', color: '#8ab661', blurb: 'Exoskeletons, swarms and chittering hunger.' },
  { id: 'mystic', name: 'Mystic', color: '#e77fb3', blurb: 'Fey glamour, charm and starlit oddity.' },
];

/** attacker → defender takes ×2 */
const SUPER: readonly (readonly [TypeId, TypeId])[] = [
  // defender ember is weak to…
  ['tidal', 'ember'], ['stone', 'ember'],
  // tidal
  ['volt', 'tidal'], ['verdant', 'tidal'],
  // verdant
  ['ember', 'verdant'], ['frost', 'verdant'], ['toxin', 'verdant'], ['gale', 'verdant'], ['chitin', 'verdant'],
  // stone
  ['tidal', 'stone'], ['verdant', 'stone'], ['brawl', 'stone'], ['alloy', 'stone'],
  // gale
  ['volt', 'gale'], ['frost', 'gale'], ['stone', 'gale'],
  // frost
  ['ember', 'frost'], ['brawl', 'frost'], ['alloy', 'frost'], ['stone', 'frost'],
  // volt
  ['stone', 'volt'],
  // umbral
  ['lumen', 'umbral'], ['mystic', 'umbral'], ['chitin', 'umbral'], ['brawl', 'umbral'],
  // lumen
  ['umbral', 'lumen'], ['stone', 'lumen'],
  // toxin
  ['stone', 'toxin'], ['psyche', 'toxin'],
  // alloy
  ['ember', 'alloy'], ['brawl', 'alloy'], ['stone', 'alloy'],
  // wisp
  ['umbral', 'wisp'], ['wisp', 'wisp'], ['lumen', 'wisp'],
  // psyche
  ['chitin', 'psyche'], ['wisp', 'psyche'], ['umbral', 'psyche'], ['mystic', 'psyche'],
  // brawl
  ['gale', 'brawl'], ['psyche', 'brawl'], ['mystic', 'brawl'],
  // drake
  ['frost', 'drake'], ['mystic', 'drake'], ['drake', 'drake'],
  // beast
  ['brawl', 'beast'],
  // chitin
  ['ember', 'chitin'], ['gale', 'chitin'], ['stone', 'chitin'], ['lumen', 'chitin'],
  // mystic
  ['toxin', 'mystic'], ['alloy', 'mystic'],
];

/** attacker → defender takes ×0.5 */
const HALF: readonly (readonly [TypeId, TypeId])[] = [
  // defender ember resists…
  ['ember', 'ember'], ['verdant', 'ember'], ['frost', 'ember'], ['chitin', 'ember'], ['alloy', 'ember'], ['mystic', 'ember'],
  // tidal
  ['ember', 'tidal'], ['tidal', 'tidal'], ['frost', 'tidal'], ['alloy', 'tidal'],
  // verdant
  ['tidal', 'verdant'], ['volt', 'verdant'], ['verdant', 'verdant'], ['stone', 'verdant'],
  // stone
  ['beast', 'stone'], ['ember', 'stone'], ['toxin', 'stone'], ['gale', 'stone'], ['frost', 'stone'],
  // gale
  ['brawl', 'gale'], ['chitin', 'gale'], ['verdant', 'gale'],
  // frost
  ['frost', 'frost'],
  // volt
  ['volt', 'volt'], ['gale', 'volt'], ['alloy', 'volt'], ['drake', 'volt'],
  // umbral
  ['umbral', 'umbral'], ['wisp', 'umbral'],
  // lumen
  ['lumen', 'lumen'], ['alloy', 'lumen'],
  // toxin
  ['brawl', 'toxin'], ['verdant', 'toxin'], ['chitin', 'toxin'], ['toxin', 'toxin'], ['mystic', 'toxin'],
  // alloy
  ['beast', 'alloy'], ['verdant', 'alloy'], ['frost', 'alloy'], ['psyche', 'alloy'], ['chitin', 'alloy'],
  ['lumen', 'alloy'], ['gale', 'alloy'], ['drake', 'alloy'], ['alloy', 'alloy'], ['toxin', 'alloy'],
  // wisp
  ['toxin', 'wisp'], ['chitin', 'wisp'],
  // psyche
  ['brawl', 'psyche'], ['psyche', 'psyche'], ['toxin', 'psyche'], ['lumen', 'psyche'],
  // brawl
  ['chitin', 'brawl'], ['stone', 'brawl'], ['umbral', 'brawl'],
  // drake
  ['ember', 'drake'], ['tidal', 'drake'], ['volt', 'drake'], ['verdant', 'drake'], ['alloy', 'drake'],
  // beast — nothing (purely offensive neutrality by design)
  // chitin
  ['brawl', 'chitin'], ['verdant', 'chitin'],
  // mystic
  ['brawl', 'mystic'], ['chitin', 'mystic'], ['umbral', 'mystic'],
];

/** attacker → defender takes 0 */
const IMMUNE: readonly (readonly [TypeId, TypeId])[] = [
  ['beast', 'wisp'],   // fang and claw pass through echoes
  ['brawl', 'wisp'],   // strikes sweep through spectres
  ['psyche', 'umbral'],// the mind cannot grasp pure shadow
];

export function buildTypeSystem(): TypeSystem {
  const chart: TypeSystem['chart'] = {};
  for (const a of DEFS) {
    chart[a.id] = {};
    for (const d of DEFS) chart[a.id][d.id] = 1;
  }
  // Apply with collision detection — a pair may be defined only once.
  const applied = new Set<string>();
  const apply = (a: TypeId, d: TypeId, v: number, kind: string): void => {
    const key = `${a}>${d}`;
    if (applied.has(key)) throw new Error(`type chart: ${key} defined twice (${kind})`);
    applied.add(key);
    chart[a][d] = v;
  };
  for (const [a, d] of SUPER) apply(a, d, 2, 'super');
  for (const [a, d] of HALF) apply(a, d, 0.5, 'half');
  for (const [a, d] of IMMUNE) apply(a, d, 0, 'immune');
  return { defs: DEFS, chart };
}
