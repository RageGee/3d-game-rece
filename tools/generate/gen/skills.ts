/**
 * Skills: gathering professions and crafting disciplines.
 * Levels 1..10, cumulative XP thresholds, station tie-ins.
 */
import type { SkillDef, SkillId } from '../../../src/content/schema.ts';

const THRESHOLDS = (scale: number): number[] =>
  Array.from({ length: 10 }, (_, i) => Math.round(scale * (i + 1) * (i + 1) * 10));

export function buildSkills(): SkillDef[] {
  const defs: SkillDef[] = [
    {
      id: 'logging', name: 'Logging',
      description: 'Fell trees and harvest wood. Higher levels unlock heartwood and ironbark.',
      levelThresholds: THRESHOLDS(30),
    },
    {
      id: 'mining', name: 'Mining',
      description: 'Break ore seams and pull gems from stone. Deeper seams need higher ranks.',
      levelThresholds: THRESHOLDS(32),
    },
    {
      id: 'herbalism', name: 'Herbalism',
      description: 'Gather reagents and blossoms for alchemy and cooking.',
      levelThresholds: THRESHOLDS(28),
    },
    {
      id: 'foraging', name: 'Foraging',
      description: 'Find edible plants, fungi and oddities in the wild.',
      levelThresholds: THRESHOLDS(26),
    },
    {
      id: 'fishing', name: 'Fishing',
      description: 'Cast into rivers and coasts. Patience, line and lure all matter.',
      levelThresholds: THRESHOLDS(30),
    },
    {
      id: 'cooking', name: 'Cooking',
      description: 'Turn ingredients into meals that buff the party in battle.',
      levelThresholds: THRESHOLDS(34), station: 'kitchen',
    },
    {
      id: 'smithing', name: 'Smithing',
      description: 'Forge and upgrade weapons and armour at the anvil.',
      levelThresholds: THRESHOLDS(36), station: 'forge',
    },
    {
      id: 'weaving', name: 'Weaving',
      description: 'Stitch sigils, cloth and light gear on the loom.',
      levelThresholds: THRESHOLDS(30), station: 'loom',
    },
    {
      id: 'alchemy', name: 'Alchemy',
      description: 'Brew tonics, oils and powders at the alchemy table.',
      levelThresholds: THRESHOLDS(34), station: 'alchemyTable',
    },
  ];
  return defs;
}

export const SKILL_IDS: SkillId[] = ['logging','mining','herbalism','foraging','fishing','cooking','smithing','weaving','alchemy'];
