/**
 * Encounter tables per biome (thicket + fishing) and loot tables for every
 * gathering node, monster drop, battle reward, chest and POI.
 */
import type {
  BiomeDef, EncounterEntry, EncounterTable, LootTable, SpeciesDef, EvolutionDef,
} from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

const BIOME_TIER: Record<string, number> = {
  meadow: 1, forest: 1, coast: 1,
  desert: 2, marsh: 2,
  highlands: 3, snow: 3, volcanic: 3,
  ruins: 4, nightwood: 4,
};

const RARITY_WEIGHT: Record<string, number> = { common: 40, uncommon: 17, rare: 5, epic: 2, legendary: 1 };

function stageDepthMap(evolutions: EvolutionDef[]): Map<string, number> {
  const incoming = new Map<string, string>();
  for (const e of evolutions) incoming.set(e.to, e.from);
  const depth = new Map<string, number>();
  for (const e of evolutions) {
    let cur = e.to;
    let d = 0;
    const seen = new Set<string>();
    while (incoming.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      cur = incoming.get(cur)!;
      d++;
    }
    depth.set(e.to, d);
  }
  return depth;
}

export function buildEncounters(
  seed: number = MASTER_SEED,
  species: SpeciesDef[],
  evolutions: EvolutionDef[],
  biomes: BiomeDef[],
): EncounterTable[] {
  const g = new Gen(subSeed(seed, 'encounters'));
  const depth = stageDepthMap(evolutions);
  const out: EncounterTable[] = [];

  for (const biome of biomes) {
    const tier = BIOME_TIER[biome.id] ?? 1;
    const baseMin = 2 + (tier - 1) * 7;
    const baseMax = 9 + (tier - 1) * 9;

    const candidates = species.filter((s) => s.habitats.includes(biome.id) && s.rarity !== 'legendary');
    const thicket: EncounterEntry[] = [];
    for (const s of candidates) {
      const d = depth.get(s.id) ?? 0;
      const weight = Math.max(1, Math.round((RARITY_WEIGHT[s.rarity] ?? 10) * [3, 1.4, 0.6][Math.min(d, 2)]));
      const offset = d * 3;
      const entry: EncounterEntry = {
        species: s.id,
        minLevel: Math.min(baseMax, baseMin + offset),
        maxLevel: Math.min(75, baseMax + offset),
        weight,
      };
      if (Array.isArray(s.activeTime)) entry.time = s.activeTime;
      if (Array.isArray(s.weather)) entry.weather = s.weather;
      thicket.push(entry);
    }

    // legendaries: rare night-time appearances in their habitats
    for (const s of species) {
      if (s.rarity !== 'legendary' || !s.habitats.includes(biome.id)) continue;
      if (g.float() < 0.55) continue; // only some legends haunt the wilds
      const lmin = Math.max(30, baseMax + 6);
      const lmax = Math.min(75, Math.max(lmin + 4, baseMax + 18));
      thicket.push({
        species: s.id,
        minLevel: lmin,
        maxLevel: lmax,
        weight: 1,
        time: ['night'],
      });
    }

    if (thicket.length === 0) {
      // guarantee at least something stirs here: borrow any species that lives here
      const fallback = species.find((s) => s.habitats.includes(biome.id));
      if (fallback) thicket.push({ species: fallback.id, minLevel: baseMin, maxLevel: baseMax, weight: 10 });
    }

    const table: EncounterTable = { id: biome.id, thicket };

    // fishing where water exists
    if (biome.gatherNodes.includes('fishSpot') || biome.gatherNodes.includes('kelpBed')) {
      const fishies = species.filter((s) =>
        s.habitats.includes(biome.id) && (s.flags.aquatic || s.art.plan === 'aquatic'));
      if (fishies.length > 0) {
        table.fishing = fishies.map((s) => ({
          species: s.id,
          minLevel: baseMin,
          maxLevel: baseMax,
          weight: Math.max(2, RARITY_WEIGHT[s.rarity] ?? 10),
        }));
      }
    }

    out.push(table);
  }

  return out;
}

/* ------------------------------------------------------------------ loot */

function entries(pairs: [string, number, number, number][]): LootTable['entries'] {
  return pairs.map(([item, weight, minQty, maxQty]) => ({ item, weight, minQty, maxQty }));
}

export function buildLoot(): LootTable[] {
  const out: LootTable[] = [];

  /* gathering nodes — tiered by biome gatherTier */
  out.push({ id: 'lt_node_tree_t1', entries: entries([
    ['it_wood_pine', 30, 1, 2], ['it_wood_oak', 25, 1, 2], ['it_misc_resin', 20, 1, 2],
    ['it_part_feather', 8, 1, 1], ['it_misc_sweetberry', 12, 1, 3],
  ]) });
  out.push({ id: 'lt_node_tree_t2', entries: entries([
    ['it_wood_ironbark', 30, 1, 2], ['it_wood_sunbleached', 22, 1, 2], ['it_misc_resin', 18, 1, 3],
    ['it_part_silk', 12, 1, 2], ['it_wood_oak', 15, 1, 1],
  ]) });
  out.push({ id: 'lt_node_tree_t3', entries: entries([
    ['it_wood_blackwood', 30, 1, 2], ['it_wood_glowwood', 24, 1, 2], ['it_part_silk', 16, 1, 2],
    ['it_core_weave_core', 6, 1, 1], ['it_misc_resin', 14, 1, 2],
  ]) });
  out.push({ id: 'lt_node_ore_t1', entries: entries([
    ['it_ore_copper', 34, 1, 3], ['it_ore_iron', 26, 1, 2], ['it_misc_scrap', 18, 1, 2],
    ['it_gem_topaz', 8, 1, 1], ['it_ore_silver', 6, 1, 1],
  ]) });
  out.push({ id: 'lt_node_ore_t2', entries: entries([
    ['it_ore_iron', 30, 1, 3], ['it_ore_silver', 24, 1, 2], ['it_ore_mythril', 14, 1, 1],
    ['it_gem_ruby', 10, 1, 1], ['it_gem_sapphire', 10, 1, 1], ['it_misc_scrap', 12, 1, 2],
  ]) });
  out.push({ id: 'lt_node_ore_t3', entries: entries([
    ['it_ore_mythril', 26, 1, 2], ['it_ore_starsteel', 22, 1, 2], ['it_ore_emberium', 14, 1, 1],
    ['it_gem_opal', 12, 1, 1], ['it_gem_obsidian', 12, 1, 1], ['it_gem_diamond', 5, 1, 1],
    ['it_core_bright_core', 7, 1, 1],
  ]) });
  out.push({ id: 'lt_node_herb_t1', entries: entries([
    ['it_herb_dewleaf', 32, 1, 3], ['it_herb_sunblossom', 26, 1, 2], ['it_herb_marshreed', 20, 1, 2],
    ['it_misc_sunroot', 14, 1, 2], ['it_fungus_cap', 12, 1, 2],
  ]) });
  out.push({ id: 'lt_node_herb_t2', entries: entries([
    ['it_herb_duskbell', 28, 1, 2], ['it_herb_frostwort', 24, 1, 2], ['it_herb_duneneedle', 22, 1, 2],
    ['it_fungus_glowcap', 18, 1, 2], ['it_herb_cinderbloom', 14, 1, 1],
  ]) });
  out.push({ id: 'lt_node_herb_t3', entries: entries([
    ['it_herb_cinderbloom', 26, 1, 2], ['it_herb_moonthistle', 18, 1, 1], ['it_fungus_voidcap', 20, 1, 2],
    ['it_fungus_stonefungus', 22, 1, 2], ['it_core_weave_core', 8, 1, 1],
  ]) });
  out.push({ id: 'lt_node_bush', entries: entries([
    ['it_misc_sweetberry', 40, 1, 4], ['it_misc_sunroot', 24, 1, 2],
    ['it_herb_dewleaf', 20, 1, 2], ['it_herb_sunblossom', 16, 1, 1],
  ]) });
  out.push({ id: 'lt_node_mushroom_t1', entries: entries([
    ['it_fungus_cap', 44, 1, 3], ['it_fungus_glowcap', 24, 1, 2], ['it_misc_resin', 16, 1, 2], ['it_fungus_stonefungus', 10, 1, 1],
  ]) });
  out.push({ id: 'lt_node_mushroom_t2', entries: entries([
    ['it_fungus_glowcap', 34, 1, 3], ['it_fungus_stonefungus', 28, 1, 2],
    ['it_fungus_voidcap', 18, 1, 1], ['it_herb_duskbell', 14, 1, 1],
  ]) });
  out.push({ id: 'lt_node_fish_t1', entries: entries([
    ['it_fish_river', 36, 1, 2], ['it_fish_silverfin', 30, 1, 2], ['it_fish_reeffin', 20, 1, 1], ['it_misc_kelp', 18, 1, 2],
  ]) });
  out.push({ id: 'lt_node_fish_t2', entries: entries([
    ['it_fish_stormcod', 30, 1, 2], ['it_fish_glacialchar', 26, 1, 2],
    ['it_fish_embereel', 18, 1, 1], ['it_fish_reeffin', 22, 1, 2], ['it_misc_kelp', 16, 1, 2],
  ]) });
  out.push({ id: 'lt_node_kelp', entries: entries([
    ['it_misc_kelp', 44, 1, 4], ['it_fish_reeffin', 24, 1, 2], ['it_fish_silverfin', 18, 1, 1], ['it_herb_marshreed', 16, 1, 2],
  ]) });
  out.push({ id: 'lt_node_driftwood', entries: entries([
    ['it_wood_sunbleached', 34, 1, 3], ['it_misc_shell', 26, 1, 2], ['it_misc_salt', 22, 1, 2], ['it_part_silk', 8, 1, 1],
  ]) });
  out.push({ id: 'lt_node_shell', entries: entries([
    ['it_misc_shell', 40, 1, 4], ['it_misc_salt', 30, 1, 3], ['it_gem_topaz', 12, 1, 1], ['it_fish_reeffin', 12, 1, 1],
  ]) });
  out.push({ id: 'lt_node_crystal_t2', entries: entries([
    ['it_gem_topaz', 26, 1, 2], ['it_gem_ruby', 22, 1, 1], ['it_gem_sapphire', 22, 1, 1],
    ['it_ore_silver', 18, 1, 2], ['it_core_weave_core', 8, 1, 1],
  ]) });
  out.push({ id: 'lt_node_crystal_t3', entries: entries([
    ['it_gem_opal', 26, 1, 2], ['it_gem_obsidian', 24, 1, 2], ['it_gem_diamond', 12, 1, 1],
    ['it_core_bright_core', 14, 1, 1], ['it_core_deep_core', 6, 1, 1], ['it_ore_starsteel', 14, 1, 1],
  ]) });
  out.push({ id: 'lt_node_scrap_t3', entries: entries([
    ['it_misc_scrap', 36, 1, 4], ['it_misc_glass', 26, 1, 3], ['it_comp_copper_wire', 12, 1, 1],
    ['it_ore_copper', 20, 1, 2],
  ]) });

  /* monster drops — two per type + shared hides */
  const partTypes = ['ember', 'tidal', 'verdant', 'stone', 'gale', 'frost', 'volt', 'umbral', 'lumen',
    'toxin', 'alloy', 'wisp', 'psyche', 'brawl', 'drake', 'beast', 'chitin', 'mystic'];
  const sharedDrops = [['it_part_hide', 24, 1, 2], ['it_part_claw', 14, 1, 1], ['it_part_fang', 14, 1, 1],
    ['it_part_horn', 8, 1, 1], ['it_part_feather', 12, 1, 1], ['it_part_silk', 10, 1, 1]];
  for (const t of partTypes) {
    out.push({
      id: `lt_monster_${t}`,
      entries: entries([
        [`it_part_${t}_a`, 30, 1, 2],
        [`it_part_${t}_b`, 10, 1, 1],
        ...sharedDrops as [string, number, number, number][],
      ]),
    });
  }
  out.push({ id: 'lt_monster_rare', entries: entries([
    ['it_core_weave_core', 30, 1, 1], ['it_core_bright_core', 14, 1, 1],
    ['it_part_drake_b', 10, 1, 1], ['it_part_mystic_b', 10, 1, 1], ['it_core_deep_core', 6, 1, 1],
    ['it_part_thickhide', 16, 1, 1], ['it_part_silk', 14, 1, 2],
  ]) });
  out.push({ id: 'lt_monster_legend', entries: entries([
    ['it_core_mythic_thread', 30, 1, 1], ['it_core_deep_core', 30, 1, 1],
    ['it_sigil_echo', 12, 1, 1], ['it_gem_diamond', 16, 1, 1], ['it_comp_moon_thread', 12, 1, 1],
  ]) });

  /* battle rewards */
  out.push({ id: 'lt_battle_common', entries: entries([
    ['it_pot_mending_tonic', 30, 1, 2], ['it_cure_salve', 18, 1, 1], ['it_cure_antitoxin', 14, 1, 1],
    ['it_sigil_crude', 16, 1, 2], ['it_pot_smoke', 12, 1, 1], ['it_pot_bait', 10, 1, 1],
    ['it_food_weaver_biscuit', 10, 1, 2],
  ]) });
  out.push({ id: 'lt_battle_rare', entries: entries([
    ['it_pot_greater_tonic', 24, 1, 1], ['it_sigil_fine', 16, 1, 1], ['it_cure_panacea', 8, 1, 1],
    ['it_pot_revive', 10, 1, 1], ['it_core_weave_core', 12, 1, 1], ['it_pot_exp', 8, 1, 1],
    ['it_comp_weave_thread', 12, 1, 1], ['it_pot_ether', 10, 1, 1],
  ]) });
  out.push({ id: 'lt_battle_legend', entries: entries([
    ['it_sigil_echo', 20, 1, 1], ['it_core_mythic_thread', 16, 1, 1], ['it_pot_greater_revive', 18, 1, 1],
    ['it_pot_elixir', 16, 1, 1], ['it_gem_diamond', 14, 1, 1], ['it_pot_exp2', 16, 1, 1],
  ]) });

  /* chests */
  out.push({ id: 'lt_chest_t1', entries: entries([
    ['it_pot_mending_tonic', 30, 1, 3], ['it_sigil_woven', 18, 1, 2], ['it_pot_bait', 16, 1, 2],
    ['it_acc_shell_charm', 8, 1, 1], ['it_acc_lantern_orb', 8, 1, 1], ['it_stone_grove', 6, 1, 1], ['it_stone_kindling', 6, 1, 1],
    ['it_pot_smoke', 12, 1, 2],
  ]) });
  out.push({ id: 'lt_chest_t2', entries: entries([
    ['it_pot_greater_tonic', 24, 1, 2], ['it_sigil_fine', 16, 1, 1], ['it_acc_rime_charm', 8, 1, 1],
    ['it_acc_sand_stride', 8, 1, 1], ['it_stone_tide', 6, 1, 1], ['it_stone_gale', 6, 1, 1],
    ['it_pot_revive', 10, 1, 1], ['it_up_weapon_t1', 6, 1, 1], ['it_up_armor_t1', 6, 1, 1],
  ]) });
  out.push({ id: 'lt_chest_t3', entries: entries([
    ['it_pot_superior_tonic', 20, 1, 2], ['it_sigil_master', 14, 1, 1], ['it_acc_deep_pearl', 8, 1, 1],
    ['it_acc_cinder_loop', 8, 1, 1], ['it_stone_rime', 6, 1, 1], ['it_stone_iron', 6, 1, 1],
    ['it_up_weapon_t2', 8, 1, 1], ['it_up_armor_t2', 8, 1, 1], ['it_pot_revive', 12, 1, 1],
  ]) });
  out.push({ id: 'lt_chest_t4', entries: entries([
    ['it_pot_superior_tonic', 18, 1, 2], ['it_sigil_sovereign', 12, 1, 1], ['it_stone_prism', 6, 1, 1],
    ['it_stone_night', 6, 1, 1], ['it_up_weapon_t3', 9, 1, 1], ['it_up_armor_t3', 9, 1, 1],
    ['it_core_deep_core', 10, 1, 1], ['it_pot_greater_revive', 12, 1, 1], ['it_acc_star_thread', 8, 1, 1],
  ]) });

  /* POI caches */
  out.push({ id: 'lt_landmark_firstloom', entries: entries([
    ['it_core_mythic_thread', 24, 1, 1], ['it_quest_loom_shard', 30, 1, 1], ['it_pot_greater_revive', 20, 1, 1],
    ['it_acc_loom_thread_ring', 6, 1, 1], ['it_pot_exp2', 20, 1, 1],
  ]) });
  out.push({ id: 'lt_landmark_sungate', entries: entries([
    ['it_gem_diamond', 20, 1, 1], ['it_quest_vault_key', 24, 1, 1], ['it_pot_elixir', 20, 1, 1],
    ['it_acc_oracle_bead', 10, 1, 1], ['it_up_weapon_t4', 12, 1, 1], ['it_up_armor_t4', 12, 1, 1],
  ]) });
  out.push({ id: 'lt_landmark_titanskull', entries: entries([
    ['it_part_ancient_hide', 26, 1, 2], ['it_core_deep_core', 18, 1, 1], ['it_acc_golem_buckle', 10, 1, 1],
    ['it_pot_whole_tonic', 20, 1, 1], ['it_up_weapon_t5', 8, 1, 1], ['it_up_armor_t5', 8, 1, 1],
  ]) });
  out.push({ id: 'lt_landmark_bellreef', entries: entries([
    ['it_quest_bell_clapper', 26, 1, 1], ['it_fish_glacialchar', 16, 1, 2], ['it_acc_tidecall_ring', 10, 1, 1],
    ['it_pot_whole_tonic', 18, 1, 1], ['it_sigil_sovereign', 10, 1, 1], ['it_comp_moon_thread', 12, 1, 1],
  ]) });
  out.push({ id: 'lt_landmark_mothcourt', entries: entries([
    ['it_quest_moth_wing', 26, 1, 1], ['it_fungus_voidcap', 16, 1, 2], ['it_acc_threads_of_glass', 8, 1, 1],
    ['it_pot_whole_tonic', 18, 1, 1], ['it_sigil_sovereign', 10, 1, 1], ['it_comp_star_thread', 14, 1, 1],
  ]) });
  out.push({ id: 'lt_vault_ochre', entries: entries([
    ['it_quest_vault_key', 30, 1, 1], ['it_up_weapon_t3', 12, 1, 1], ['it_up_armor_t3', 12, 1, 1],
    ['it_pot_superior_tonic', 20, 1, 2], ['it_stone_kindling', 8, 1, 1], ['it_stone_grove', 8, 1, 1],
    ['it_acc_duelist_pin', 10, 1, 1],
  ]) });
  out.push({ id: 'lt_vault_rime', entries: entries([
    ['it_quest_expedition_journal', 10, 1, 1], ['it_up_weapon_t4', 12, 1, 1], ['it_up_armor_t4', 12, 1, 1],
    ['it_pot_whole_tonic', 20, 1, 1], ['it_stone_rime', 8, 1, 1], ['it_stone_night', 8, 1, 1],
    ['it_acc_glacier_eye', 10, 1, 1], ['it_core_deep_core', 12, 1, 1],
  ]) });

  /* quest-item source: landmark tables carry the story pickups */
  return out;
}
