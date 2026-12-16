/**
 * Original creature species for Whispering Vale.
 *
 * Data-driven on purpose: gameplay systems (spawning, AI, interaction,
 * traversal) read these tables instead of hard-coding creatures. New species
 * can be added here without touching engine code. Inspired by the relational
 * organisation of PokeAPI's schema, but 100% original content and IP.
 */
import type { BiomeSample } from '../world/terrain';
import type { FlightProfile } from '../player/flight';

export type BiomeName = BiomeSample['name'];
export type Archetype = 'mossling' | 'gustwing' | 'stoneling' | 'brookskip';
export type Behaviour = 'shy' | 'curious' | 'neutral' | 'playful';

export interface CreatureCapabilities {
  /** Can carry the player (ground riding). */
  ride: boolean;
  /** Can break boulder obstacles. */
  smash: boolean;
  /** Can clear vegetation obstacles (vines, brambles). */
  cut: boolean;
  /** Swims fast in water. */
  swim: boolean;
  /** Future: gliding traversal. */
  glide: boolean;
  /** Can be flown as an aerial mount (requires a flightProfile). */
  flight: boolean;
}

export interface SpeciesDef {
  id: string;
  name: string;
  archetype: Archetype;
  /** Visual scale multiplier. */
  size: number;
  colorPrimary: number;
  colorSecondary: number;
  colorAccent: number;
  /** Wander speed (world units/s). */
  speed: number;
  /** Flee / run speed. */
  runSpeed: number;
  /** Distance at which the creature notices the player. */
  detectRadius: number;
  habitats: BiomeName[];
  behaviour: Behaviour;
  capabilities: CreatureCapabilities;
  /**
   * Aerial traversal characteristics. Present if and only if the species can
   * be flown — future flying creatures plug in their own profile here and the
   * shared FlightController handles the rest.
   */
  flightProfile?: FlightProfile;
  description: string;
}

export const SPECIES: SpeciesDef[] = [
  {
    id: 'mossling',
    name: 'Mossling',
    archetype: 'mossling',
    size: 0.85,
    colorPrimary: 0x6fae5a,
    colorSecondary: 0x4c7c3e,
    colorAccent: 0xcde86a,
    speed: 3.1,
    runSpeed: 7.4,
    detectRadius: 14,
    habitats: ['forest', 'grass'],
    behaviour: 'shy',
    capabilities: { ride: false, smash: false, cut: true, swim: false, glide: false, flight: false },
    description: 'A mossy ball of forest curiosity. Bolts when startled, but its razor leaf-blades make it the only creature that can cut through vine thickets.',
  },
  {
    id: 'gustwing',
    name: 'Gustwing',
    archetype: 'gustwing',
    size: 1.0,
    colorPrimary: 0x7fb4d8,
    colorSecondary: 0xe8eef2,
    colorAccent: 0xe8a13c,
    speed: 4.2,
    runSpeed: 11.5,
    detectRadius: 22,
    habitats: ['shore', 'grass', 'rock'],
    behaviour: 'curious',
    capabilities: { ride: false, smash: false, cut: false, swim: false, glide: true, flight: true },
    flightProfile: {
      cruiseSpeed: 26,
      maxSpeed: 38,
      climbRate: 11,
      descendRate: 17,
      takeoffClimb: 9,
      turnRate: 2.4,
      accel: 15,
      ceiling: 120,
      stallSpeed: 7,
    },
    description: 'A river-valley glider that rides the thermals. Bold enough to investigate anything that moves — and strong enough to carry a rider into the sky.',
  },
  {
    id: 'stoneling',
    name: 'Stoneling',
    archetype: 'stoneling',
    size: 1.25,
    colorPrimary: 0x8d867c,
    colorSecondary: 0x635c52,
    colorAccent: 0xc2a36a,
    speed: 2.5,
    runSpeed: 5.8,
    detectRadius: 11,
    habitats: ['rock', 'snow', 'grass'],
    behaviour: 'neutral',
    capabilities: { ride: true, smash: true, cut: false, swim: false, glide: false, flight: false },
    description: 'A steady four-legged boulder with stone plates. Strong enough to carry a rider and crack fallen rocks.',
  },
  {
    id: 'brookskip',
    name: 'Brookskip',
    archetype: 'brookskip',
    size: 0.75,
    colorPrimary: 0x4fa88c,
    colorSecondary: 0x2e7c68,
    colorAccent: 0xf0e07a,
    speed: 3.7,
    runSpeed: 8.6,
    detectRadius: 16,
    habitats: ['shore', 'water', 'grass'],
    behaviour: 'playful',
    capabilities: { ride: false, smash: false, cut: false, swim: true, glide: false, flight: false },
    description: 'A spring-legged river hopper. Dances at the water line and loves company.',
  },
];

export function speciesById(id: string): SpeciesDef {
  const s = SPECIES.find((sp) => sp.id === id);
  if (!s) throw new Error(`Unknown species: ${id}`);
  return s;
}

/** Species that can spawn in a given biome (weighted by habitat list length). */
export function speciesForBiome(biome: BiomeName): SpeciesDef[] {
  return SPECIES.filter((s) => s.habitats.includes(biome));
}
