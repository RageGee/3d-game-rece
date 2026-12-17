/**
 * Weather states and the ten biomes of Aethra — palettes, encounter rates,
 * gathering nodes and travel feel. Palettes drive the renderer's tile colours.
 */
import type { BiomeDef, WeatherDef } from '../../../src/content/schema.ts';

export function buildWeather(): WeatherDef[] {
  return [
    { id: 'none', name: 'Clear', battleNote: 'Skies are calm.', fieldNote: 'Good travelling weather.' },
    { id: 'rain', name: 'Rain', battleNote: 'Rain falls — Tidal techniques surge.', fieldNote: 'The weave glistens.' },
    { id: 'sun', name: 'Sun', battleNote: 'Harsh sun — Ember techniques surge.', fieldNote: 'Light pours through the canopy.' },
    { id: 'hail', name: 'Hail', battleNote: 'Hail patters — Frost techniques surge.', fieldNote: 'Ice rims every stone.' },
    { id: 'sand', name: 'Sandstorm', battleNote: 'Sand scours the field — Stone techniques surge.', fieldNote: 'The horizon is a brown veil.' },
  ];
}

export function buildBiomes(): BiomeDef[] {
  return [
    {
      id: 'meadow',
      name: 'Verdant Commons',
      palette: {
        ground: ['#3f7a34', '#4f9140', '#63ab4f', '#7cc262'],
        accent: ['#e8d97a', '#d97aa8', '#f2f0dc', '#c9e27a'],
        props: ['#35652f', '#478a3c', '#66b04f', '#8fc96a'],
      },
      encounterRate: 0.10,
      weather: ['none', 'rain', 'sun'],
      gatherNodes: ['tree', 'herbPatch', 'berryBush'],
      gatherTier: 1,
      travelCost: 1,
      blurb: 'Rolling grassland around Loomreach — the first weave every Weaver walks.',
    },
    {
      id: 'forest',
      name: 'Whisperwood',
      palette: {
        ground: ['#2e5d2b', '#3a7033', '#48853e', '#579a4b'],
        accent: ['#c4d47a', '#a86fd4', '#e0e6c0', '#6fbf7a'],
        props: ['#27502a', '#356832', '#43813d', '#549a4b'],
      },
      encounterRate: 0.13,
      weather: ['none', 'rain'],
      gatherNodes: ['tree', 'mushroom', 'herbPatch'],
      gatherTier: 1,
      travelCost: 1.1,
      blurb: 'Deep, humming woodland where the canopy keeps its own dusk.',
    },
    {
      id: 'desert',
      name: 'Sunscorch Flats',
      palette: {
        ground: ['#b98a4e', '#cc9d5e', '#dcb475', '#eccf96'],
        accent: ['#5f8a4a', '#8f5f3a', '#f4e3b0', '#c26a3a'],
        props: ['#7a5a34', '#96713f', '#b4894d', '#5f8a4a'],
      },
      encounterRate: 0.08,
      weather: ['sun', 'sand'],
      gatherNodes: ['oreVein', 'herbPatch', 'shellBank'],
      gatherTier: 2,
      travelCost: 1.15,
      blurb: 'Baked dunes and glassed stone. Caravans cross only at dawn.',
    },
    {
      id: 'marsh',
      name: 'Mirefen',
      palette: {
        ground: ['#3d5a44', '#4a6b50', '#587d5c', '#67906a'],
        accent: ['#7fae57', '#5f93a8', '#b8d06a', '#4e7f8f'],
        props: ['#33513f', '#41644c', '#527a58', '#67936a'],
      },
      encounterRate: 0.14,
      weather: ['none', 'rain'],
      gatherNodes: ['herbPatch', 'mushroom', 'kelpBed', 'fishSpot'],
      gatherTier: 2,
      travelCost: 1.25,
      blurb: 'Breathing peat and lantern-mist. Something is always watching.',
    },
    {
      id: 'snow',
      name: 'Palefang Reach',
      palette: {
        ground: ['#8fa8bd', '#a5bccf', '#bdd1e0', '#d6e5f0'],
        accent: ['#6fa3c4', '#e8f4ff', '#9fc4de', '#cfe4f4'],
        props: ['#5f7a91', '#7591a8', '#8fa8bd', '#e8f4ff'],
      },
      encounterRate: 0.09,
      weather: ['none', 'hail'],
      gatherNodes: ['oreVein', 'tree', 'herbPatch'],
      gatherTier: 2,
      travelCost: 1.2,
      blurb: 'A white silence broken by cracking ice and blue firelight.',
    },
    {
      id: 'volcanic',
      name: 'Cinderhollow',
      palette: {
        ground: ['#4a2f2b', '#5f3a33', '#75453b', '#8d5548'],
        accent: ['#d9622b', '#f2a33c', '#a84a2f', '#e8c05a'],
        props: ['#3a2422', '#512f2a', '#6b3b31', '#d9622b'],
      },
      encounterRate: 0.11,
      weather: ['sun', 'sand'],
      gatherNodes: ['oreVein', 'crystal', 'scrapPile'],
      gatherTier: 3,
      travelCost: 1.3,
      blurb: 'Old forges buried in ash. The stone still remembers hammering.',
    },
    {
      id: 'coast',
      name: 'Saltwake Shore',
      palette: {
        ground: ['#d8c489', '#e3d29d', '#eeddb2', '#f6e9c8'],
        accent: ['#4a90a4', '#7fc4d4', '#e08a5a', '#f0f0d8'],
        props: ['#b09a62', '#c4ad72', '#8a7a4e', '#4a90a4'],
      },
      encounterRate: 0.07,
      weather: ['none', 'rain'],
      gatherNodes: ['driftwood', 'kelpBed', 'fishSpot', 'shellBank'],
      gatherTier: 1,
      travelCost: 1,
      blurb: 'Tide-combed beaches where weavers net sky-fish at low water.',
    },
    {
      id: 'highlands',
      name: 'Stormcrag Heights',
      palette: {
        ground: ['#5d6b52', '#6d7c5f', '#7f8f6e', '#93a380'],
        accent: ['#7a7f88', '#b8c4d0', '#8fae6a', '#586878'],
        props: ['#4c5946', '#5d6b52', '#6f7f61', '#7a7f88'],
      },
      encounterRate: 0.10,
      weather: ['none', 'rain', 'hail'],
      gatherNodes: ['oreVein', 'crystal', 'tree'],
      gatherTier: 2,
      travelCost: 1.35,
      blurb: 'Wind-scoured terraces where thunder walks on four legs.',
    },
    {
      id: 'ruins',
      name: 'Oldweave Ruins',
      palette: {
        ground: ['#6b655c', '#7d776d', '#8f887d', '#a29a8e'],
        accent: ['#6a7a4a', '#9fb8c9', '#c9c2a8', '#5a544c'],
        props: ['#57514a', '#6b655c', '#7f786e', '#6a7a4a'],
      },
      encounterRate: 0.12,
      weather: ['none', 'rain'],
      gatherNodes: ['scrapPile', 'crystal', 'mushroom'],
      gatherTier: 3,
      travelCost: 1.1,
      blurb: 'A city that unraveled mid-thought. Its echoes still argue.',
    },
    {
      id: 'nightwood',
      name: 'Gloamhollow',
      palette: {
        ground: ['#26313f', '#2f3d4e', '#3a4a5e', '#46586e'],
        accent: ['#7fe0c3', '#b0e57a', '#5f7fa8', '#8f6fd4'],
        props: ['#1e2733', '#26313f', '#324155', '#7fe0c3'],
      },
      encounterRate: 0.15,
      weather: ['none', 'rain'],
      gatherNodes: ['tree', 'mushroom', 'herbPatch', 'crystal'],
      gatherTier: 3,
      travelCost: 1.2,
      blurb: 'A wood lit by its own moons. Glowcaps mark the safe paths.',
    },
  ];
}
