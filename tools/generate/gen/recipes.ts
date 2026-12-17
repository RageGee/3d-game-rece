/**
 * Recipe factory — ~180 recipes across six stations, gated by skills.
 * Chains: raw materials → components → equipment/consumables. Validation
 * guarantees every ingredient has a source and every result is useful.
 */
import type { RecipeDef, SkillId, StationId, WeaponClass } from '../../../src/content/schema.ts';

const TIER_INGOT = ['copper', 'iron', 'silver', 'mythril', 'starsteel', 'emberium'];
const TIER_PLANK = ['pine', 'oak', 'ironbark', 'blackwood', 'sunbleached', 'glowwood'];

export function buildRecipes(): RecipeDef[] {
  const out: RecipeDef[] = [];
  let n = 0;
  const add = (r: Omit<RecipeDef, 'id' | 'xp' | 'discovery'> & { xp?: number; discovery?: RecipeDef['discovery'] }): void => {
    n++;
    out.push({
      id: `rc_${String(n).padStart(3, '0')}_${r.result.item.replace(/_/g, '')}`,
      xp: r.xp ?? 15 + r.result.qty * 5,
      discovery: 'known' as const,
      ...r,
    });
  };

  /* ---------------------------------------------------------- weapons */
  const weaponInputs: Record<WeaponClass, { ore: number; base: string; comp?: string }> = {
    blade: { ore: 1, base: 'it_wood_oak' },
    greatblade: { ore: 3, base: 'it_wood_ironbark' },
    dagger: { ore: 1, base: 'it_part_silk' },
    spear: { ore: 2, base: 'it_wood_pine' },
    staff: { ore: 1, base: 'it_wood_glowwood' },
    bow: { ore: 0, base: 'it_wood_ironbark', comp: 'it_comp_silk_thread' },
    hammer: { ore: 4, base: 'it_wood_oak' },
    talisman: { ore: 1, base: 'it_comp_weave_thread' },
  };
  const weaponClassList = Object.keys(weaponInputs) as WeaponClass[];
  for (const cls of weaponClassList) {
    const spec = weaponInputs[cls];
    for (let tier = 1; tier <= 6; tier++) {
      const inputs: { item: string; qty: number }[] = [];
      if (spec.ore > 0) inputs.push({ item: `it_ore_${TIER_INGOT[tier - 1]}`, qty: 2 + tier });
      inputs.push({ item: spec.base, qty: 2 + Math.floor(tier / 2) });
      if (spec.comp) inputs.push({ item: spec.comp, qty: tier });
      inputs.push({ item: 'it_part_silk', qty: Math.max(1, tier - 1) });
      add({
        station: 'forge',
        result: { item: `it_wpn_${cls}_t${tier}`, qty: 1 },
        inputs,
        skill: { id: 'smithing' as SkillId, level: Math.min(10, tier + (tier >= 4 ? 1 : 0)) },
        note: `Forge a tier-${tier} ${cls}.`,
      });
    }
  }

  /* ----------------------------------------------------------- armour */
  const armorInputs: Record<string, { primary: (t: number) => string; qty: number }> = {
    light: { primary: () => 'it_part_thickhide', qty: 3 },
    medium: { primary: (t) => `it_ore_${TIER_INGOT[Math.min(5, t + 1)]}`, qty: 3 },
    heavy: { primary: (t) => `it_ore_${TIER_INGOT[Math.min(5, t + 1)]}`, qty: 5 },
  };
  for (const cls of ['light', 'medium', 'heavy'] as const) {
    for (let tier = 1; tier <= 6; tier++) {
      const spec = armorInputs[cls];
      add({
        station: 'forge',
        result: { item: `it_arm_${cls}_t${tier}`, qty: 1 },
        inputs: [
          { item: spec.primary(tier), qty: spec.qty + Math.floor(tier / 2) },
          { item: tier >= 3 ? 'it_comp_reinforced_leather' : 'it_comp_leather', qty: 2 + Math.floor(tier / 2) },
          { item: `it_part_hide`, qty: tier },
        ],
        skill: { id: 'smithing' as SkillId, level: Math.min(10, tier + (tier >= 4 ? 1 : 0)) },
        note: `Forge tier-${tier} ${cls} armour.`,
      });
    }
  }

  /* ------------------------------------------------------------- tools */
  const toolStation: Record<SkillId, StationId> = {
    logging: 'workbench', mining: 'workbench', herbalism: 'workbench', foraging: 'workbench',
    fishing: 'workbench', cooking: 'kitchen', smithing: 'forge', weaving: 'loom', alchemy: 'alchemyTable',
  };
  const toolMat: Record<SkillId, string> = {
    logging: 'it_wood_oak', mining: 'it_ore_iron', herbalism: 'it_herb_dewleaf',
    foraging: 'it_misc_resin', fishing: 'it_wood_pine', cooking: 'it_ore_copper',
    smithing: 'it_ore_iron', weaving: 'it_part_silk', alchemy: 'it_misc_glass',
  };
  const toolList: SkillId[] = ['logging', 'mining', 'herbalism', 'foraging', 'fishing', 'cooking', 'smithing', 'weaving', 'alchemy'];
  for (const skill of toolList) {
    for (let tier = 1; tier <= 3; tier++) {
      add({
        station: toolStation[skill],
        result: { item: `it_tool_${skill}_t${tier}`, qty: 1 },
        inputs: [
          { item: toolMat[skill], qty: 2 + tier },
          { item: tier >= 2 ? 'it_comp_silk_thread' : 'it_part_silk', qty: tier },
          { item: 'it_part_fang', qty: Math.max(1, tier - 1) },
        ],
        skill: { id: skill, level: tier * 3 - 1 },
        note: `Craft a tier-${tier} ${skill} tool.`,
      });
    }
  }

  /* ------------------------------------------------------------- sigils */
  const sigilInputs: Record<string, { item: string; qty: number }[]> = {
    crude: [{ item: 'it_part_silk', qty: 2 }, { item: 'it_misc_resin', qty: 1 }],
    woven: [{ item: 'it_part_silk', qty: 3 }, { item: 'it_comp_silk_thread', qty: 2 }],
    fine: [{ item: 'it_comp_weave_thread', qty: 3 }, { item: 'it_part_silk', qty: 2 }],
    master: [{ item: 'it_comp_weave_thread', qty: 4 }, { item: 'it_core_weave_core', qty: 1 }, { item: 'it_part_silk', qty: 3 }],
    sovereign: [{ item: 'it_comp_star_thread', qty: 3 }, { item: 'it_core_bright_core', qty: 1 }, { item: 'it_comp_weave_thread', qty: 3 }],
    echo: [{ item: 'it_comp_moon_thread', qty: 3 }, { item: 'it_core_deep_core', qty: 1 }, { item: 'it_core_mythic_thread', qty: 1 }],
    prism: [{ item: 'it_comp_star_thread', qty: 2 }, { item: 'it_gem_opal', qty: 2 }, { item: 'it_core_bright_core', qty: 1 }],
  };
  const sigilLevel: Record<string, number> = { crude: 1, woven: 2, fine: 4, master: 6, sovereign: 8, echo: 10, prism: 7 };
  for (const [key, inputs] of Object.entries(sigilInputs)) {
    add({
      station: 'loom',
      result: { item: `it_sigil_${key}`, qty: key === 'crude' ? 3 : key === 'woven' ? 3 : key === 'echo' ? 1 : 2 },
      inputs,
      skill: { id: 'weaving', level: sigilLevel[key] },
      note: `Weave ${key} sigils.`,
    });
  }

  /* --------------------------------------------------------- components */
  TIER_INGOT.forEach((ore, i) => {
    add({
      station: 'forge',
      result: { item: `it_comp_ingot_${ore}`, qty: 2 },
      inputs: [{ item: `it_ore_${ore}`, qty: 3 + i }, { item: 'it_misc_scrap', qty: 1 }],
      skill: { id: 'smithing', level: Math.min(10, i + 1) },
    });
  });
  TIER_PLANK.forEach((wood, i) => {
    add({
      station: 'workbench',
      result: { item: `it_comp_plank_${wood}`, qty: 2 },
      inputs: [{ item: `it_wood_${wood}`, qty: 3 }],
      skill: { id: 'logging', level: Math.min(10, i + 1) },
    });
  });
  const compRecipes: [string, StationId, SkillId, { item: string; qty: number }[], number][] = [
    ['leather', 'workbench', 'foraging', [{ item: 'it_part_hide', qty: 2 }, { item: 'it_misc_salt', qty: 1 }], 1],
    ['reinforced_leather', 'workbench', 'foraging', [{ item: 'it_comp_leather', qty: 2 }, { item: 'it_part_thickhide', qty: 2 }], 4],
    ['dragonscale_cloth', 'loom', 'weaving', [{ item: 'it_comp_reinforced_leather', qty: 2 }, { item: 'it_part_drake_b', qty: 2 }], 8],
    ['silk_thread', 'loom', 'weaving', [{ item: 'it_part_silk', qty: 3 }], 1],
    ['weave_thread', 'loom', 'weaving', [{ item: 'it_comp_silk_thread', qty: 2 }, { item: 'it_core_weave_core', qty: 1 }], 3],
    ['star_thread', 'loom', 'weaving', [{ item: 'it_comp_weave_thread', qty: 2 }, { item: 'it_core_bright_core', qty: 1 }], 6],
    ['moon_thread', 'loom', 'weaving', [{ item: 'it_comp_star_thread', qty: 2 }, { item: 'it_gem_opal', qty: 1 }], 8],
    ['combat_oil', 'alchemyTable', 'alchemy', [{ item: 'it_herb_cinderbloom', qty: 2 }, { item: 'it_part_ember_a', qty: 1 }], 3],
    ['sharpen_oil', 'alchemyTable', 'alchemy', [{ item: 'it_gem_obsidian', qty: 1 }, { item: 'it_herb_sunblossom', qty: 2 }], 3],
    ['ward_oil', 'alchemyTable', 'alchemy', [{ item: 'it_herb_frostwort', qty: 2 }, { item: 'it_part_frost_a', qty: 1 }], 4],
    ['glow_powder', 'alchemyTable', 'alchemy', [{ item: 'it_fungus_glowcap', qty: 2 }, { item: 'it_misc_salt', qty: 1 }], 2],
    ['impact_powder', 'alchemyTable', 'alchemy', [{ item: 'it_ore_iron', qty: 2 }, { item: 'it_fungus_stonefungus', qty: 1 }], 3],
    ['quiet_powder', 'alchemyTable', 'alchemy', [{ item: 'it_fungus_voidcap', qty: 1 }, { item: 'it_herb_duskbell', qty: 2 }], 5],
    ['glass_lens', 'workbench', 'foraging', [{ item: 'it_misc_glass', qty: 3 }, { item: 'it_misc_salt', qty: 2 }], 2],
    ['focus_lens', 'workbench', 'foraging', [{ item: 'it_comp_glass_lens', qty: 2 }, { item: 'it_gem_sapphire', qty: 1 }], 6],
    ['resin_paste', 'alchemyTable', 'alchemy', [{ item: 'it_misc_resin', qty: 3 }], 1],
    ['bone_paste', 'alchemyTable', 'alchemy', [{ item: 'it_part_fang', qty: 2 }, { item: 'it_part_horn', qty: 1 }], 3],
    ['copper_wire', 'forge', 'smithing', [{ item: 'it_comp_ingot_copper', qty: 1 }], 2],
    ['silver_wire', 'forge', 'smithing', [{ item: 'it_comp_ingot_silver', qty: 1 }], 4],
  ];
  for (const [key, station, skill, inputs, level] of compRecipes) {
    add({
      station,
      result: { item: `it_comp_${key}`, qty: 2 },
      inputs,
      skill: { id: skill, level },
    });
  }

  /* ------------------------------------------------------------ potions */
  const alchemyRecipes: [string, { item: string; qty: number }[], number][] = [
    ['it_pot_mending_tonic', [{ item: 'it_herb_dewleaf', qty: 2 }, { item: 'it_misc_sweetberry', qty: 1 }], 1],
    ['it_pot_greater_tonic', [{ item: 'it_herb_sunblossom', qty: 2 }, { item: 'it_herb_dewleaf', qty: 2 }, { item: 'it_misc_sweetberry', qty: 2 }], 3],
    ['it_pot_superior_tonic', [{ item: 'it_herb_moonthistle', qty: 1 }, { item: 'it_herb_cinderbloom', qty: 2 }, { item: 'it_fungus_glowcap', qty: 2 }], 6],
    ['it_pot_whole_tonic', [{ item: 'it_herb_moonthistle', qty: 3 }, { item: 'it_core_bright_core', qty: 1 }, { item: 'it_gem_diamond', qty: 1 }], 9],
    ['it_cure_salve', [{ item: 'it_herb_cinderbloom', qty: 1 }, { item: 'it_misc_resin', qty: 1 }], 1],
    ['it_cure_antitoxin', [{ item: 'it_fungus_cap', qty: 2 }, { item: 'it_herb_marshreed', qty: 1 }], 1],
    ['it_cure_thaw_draught', [{ item: 'it_herb_frostwort', qty: 2 }, { item: 'it_misc_salt', qty: 1 }], 2],
    ['it_cure_wake_tonic', [{ item: 'it_herb_duskbell', qty: 2 }, { item: 'it_fungus_glowcap', qty: 1 }], 2],
    ['it_cure_focus_salt', [{ item: 'it_gem_topaz', qty: 1 }, { item: 'it_herb_dewleaf', qty: 2 }], 3],
    ['it_cure_shock_charm', [{ item: 'it_part_volt_a', qty: 1 }, { item: 'it_herb_duneneedle', qty: 2 }], 3],
    ['it_cure_panacea', [{ item: 'it_herb_moonthistle', qty: 2 }, { item: 'it_core_weave_core', qty: 1 }, { item: 'it_fungus_voidcap', qty: 1 }], 7],
    ['it_pot_ether', [{ item: 'it_fungus_glowcap', qty: 2 }, { item: 'it_gem_opal', qty: 1 }], 4],
    ['it_pot_elixir', [{ item: 'it_core_deep_core', qty: 1 }, { item: 'it_herb_moonthistle', qty: 2 }], 8],
    ['it_pot_revive', [{ item: 'it_core_weave_core', qty: 1 }, { item: 'it_herb_sunblossom', qty: 3 }], 4],
    ['it_pot_greater_revive', [{ item: 'it_core_bright_core', qty: 1 }, { item: 'it_herb_moonthistle', qty: 2 }, { item: 'it_gem_ruby', qty: 1 }], 7],
    ['it_pot_smoke', [{ item: 'it_fungus_voidcap', qty: 1 }, { item: 'it_misc_resin', qty: 2 }], 1],
    ['it_pot_bait', [{ item: 'it_misc_sweetberry', qty: 3 }, { item: 'it_fungus_cap', qty: 1 }], 1],
    ['it_pot_lure', [{ item: 'it_herb_duskbell', qty: 2 }, { item: 'it_fish_silverfin', qty: 1 }], 4],
    ['it_buff_might', [{ item: 'it_herb_cinderbloom', qty: 2 }, { item: 'it_part_brawl_a', qty: 1 }], 3],
    ['it_buff_ward', [{ item: 'it_herb_frostwort', qty: 2 }, { item: 'it_part_stone_a', qty: 1 }], 3],
    ['it_buff_swiftness', [{ item: 'it_herb_duneneedle', qty: 2 }, { item: 'it_part_gale_a', qty: 1 }], 3],
    ['it_buff_clarity', [{ item: 'it_fungus_voidcap', qty: 1 }, { item: 'it_part_psyche_a', qty: 1 }], 4],
    ['it_buff_resist', [{ item: 'it_herb_marshreed', qty: 2 }, { item: 'it_part_mystic_a', qty: 1 }], 4],
  ];
  for (const [item, inputs, level] of alchemyRecipes) {
    add({ station: 'alchemyTable', result: { item, qty: item.includes('pot_') && item.includes('tonic') ? 2 : 1 }, inputs, skill: { id: 'alchemy', level } });
  }

  /* --------------------------------------------------------------- food */
  const kitchenRecipes: [string, StationId, { item: string; qty: number }[], number][] = [
    ['it_food_grilled_fish', 'campfire', [{ item: 'it_fish_river', qty: 1 }], 1],
    ['it_food_weaver_biscuit', 'campfire', [{ item: 'it_misc_sunroot', qty: 2 }], 1],
    ['it_food_berry_tart', 'campfire', [{ item: 'it_misc_sweetberry', qty: 3 }], 1],
    ['it_food_sun_salad', 'kitchen', [{ item: 'it_misc_sunroot', qty: 2 }, { item: 'it_herb_dewleaf', qty: 1 }], 1],
    ['it_food_fish_pie', 'kitchen', [{ item: 'it_fish_river', qty: 2 }, { item: 'it_misc_sunroot', qty: 1 }], 2],
    ['it_food_ember_skewer', 'kitchen', [{ item: 'it_fish_reeffin', qty: 1 }, { item: 'it_herb_cinderbloom', qty: 1 }], 2],
    ['it_food_dune_couscous', 'kitchen', [{ item: 'it_misc_sunroot', qty: 3 }, { item: 'it_herb_duneneedle', qty: 1 }], 2],
    ['it_food_saltfish_board', 'kitchen', [{ item: 'it_fish_silverfin', qty: 2 }, { item: 'it_misc_salt', qty: 2 }], 2],
    ['it_food_kelp_roll', 'kitchen', [{ item: 'it_misc_kelp', qty: 3 }, { item: 'it_fish_reeffin', qty: 1 }], 3],
    ['it_food_mushroom_risotto', 'kitchen', [{ item: 'it_fungus_cap', qty: 3 }, { item: 'it_misc_sunroot', qty: 1 }], 3],
    ['it_food_storm_stew', 'kitchen', [{ item: 'it_fish_stormcod', qty: 1 }, { item: 'it_herb_marshreed', qty: 2 }], 4],
    ['it_food_marsh_gumbo', 'kitchen', [{ item: 'it_fish_stormcod', qty: 1 }, { item: 'it_fungus_cap', qty: 2 }, { item: 'it_herb_marshreed', qty: 1 }], 4],
    ['it_food_glacier_sorbet', 'kitchen', [{ item: 'it_herb_frostwort', qty: 2 }, { item: 'it_misc_sweetberry', qty: 2 }], 4],
    ['it_food_glowcap_lantern', 'kitchen', [{ item: 'it_fungus_glowcap', qty: 3 }, { item: 'it_herb_dewleaf', qty: 1 }], 4],
    ['it_food_kebab_spiced', 'kitchen', [{ item: 'it_fish_reeffin', qty: 1 }, { item: 'it_herb_duneneedle', qty: 2 }], 5],
    ['it_food_cream_of_frost', 'kitchen', [{ item: 'it_herb_frostwort', qty: 3 }, { item: 'it_fungus_glowcap', qty: 1 }], 5],
    ['it_food_hunter_stew', 'kitchen', [{ item: 'it_part_fang', qty: 2 }, { item: 'it_herb_sunblossom', qty: 2 }, { item: 'it_misc_sunroot', qty: 1 }], 5],
    ['it_food_night_broth', 'kitchen', [{ item: 'it_fungus_voidcap', qty: 1 }, { item: 'it_herb_duskbell', qty: 2 }], 6],
    ['it_food_tidebroth', 'kitchen', [{ item: 'it_fish_glacialchar', qty: 1 }, { item: 'it_misc_kelp', qty: 2 }], 6],
    ['it_food_verdant_wrap', 'kitchen', [{ item: 'it_herb_marshreed', qty: 2 }, { item: 'it_misc_sunroot', qty: 2 }, { item: 'it_herb_dewleaf', qty: 1 }], 6],
    ['it_food_gale_meringue', 'kitchen', [{ item: 'it_fish_silverfin', qty: 1 }, { item: 'it_herb_duneneedle', qty: 1 }, { item: 'it_misc_sweetberry', qty: 2 }], 7],
    ['it_food_stone_hardbread', 'kitchen', [{ item: 'it_fungus_stonefungus', qty: 2 }, { item: 'it_misc_sunroot', qty: 3 }], 7],
    ['it_food_beast_jerky', 'kitchen', [{ item: 'it_part_hide', qty: 2 }, { item: 'it_misc_salt', qty: 2 }], 5],
    ['it_food_chitin_crunch', 'kitchen', [{ item: 'it_part_chitin_a', qty: 2 }, { item: 'it_herb_sunblossom', qty: 1 }], 6],
    ['it_food_cinder_cake', 'kitchen', [{ item: 'it_fish_embereel', qty: 1 }, { item: 'it_herb_cinderbloom', qty: 2 }], 8],
    ['it_food_lumen_custard', 'kitchen', [{ item: 'it_herb_moonthistle', qty: 1 }, { item: 'it_fungus_glowcap', qty: 2 }, { item: 'it_gem_opal', qty: 1 }], 9],
    ['it_food_midnight_mooncake', 'kitchen', [{ item: 'it_herb_moonthistle', qty: 2 }, { item: 'it_fungus_voidcap', qty: 1 }, { item: 'it_misc_sweetberry', qty: 2 }], 9],
    ['it_food_mystic_macaron', 'kitchen', [{ item: 'it_part_mystic_a', qty: 1 }, { item: 'it_herb_duskbell', qty: 1 }, { item: 'it_misc_sweetberry', qty: 2 }], 8],
    ['it_food_hearty_lasagna', 'kitchen', [{ item: 'it_part_hide', qty: 1 }, { item: 'it_misc_sunroot', qty: 3 }, { item: 'it_fungus_cap', qty: 2 }], 8],
    ['it_food_royal_feast', 'kitchen', [{ item: 'it_fish_glacialchar', qty: 1 }, { item: 'it_fish_embereel', qty: 1 }, { item: 'it_herb_moonthistle', qty: 1 }, { item: 'it_core_bright_core', qty: 1 }, { item: 'it_gem_ruby', qty: 1 }], 10],
  ];
  for (const [item, station, inputs, level] of kitchenRecipes) {
    add({ station, result: { item, qty: 1 }, inputs, skill: { id: 'cooking', level } });
  }

  /* ----------------------------------------------------------- upgrades */
  for (let tier = 1; tier <= 6; tier++) {
    add({
      station: 'forge',
      result: { item: `it_up_weapon_t${tier}`, qty: 1 },
      inputs: [
        { item: `it_ore_${TIER_INGOT[Math.min(5, tier)]}`, qty: 3 + tier },
        { item: tier >= 3 ? `it_gem_${['topaz', 'ruby', 'sapphire', 'opal', 'obsidian', 'diamond'][tier - 3] ?? 'topaz'}` : 'it_misc_scrap', qty: tier >= 3 ? 1 : 2 },
        { item: 'it_comp_sharpen_oil', qty: 1 },
      ],
      skill: { id: 'smithing', level: Math.min(10, tier + 1) },
      note: 'Upgrade material for weapons.',
    });
    add({
      station: 'forge',
      result: { item: `it_up_armor_t${tier}`, qty: 1 },
      inputs: [
        { item: `it_comp_ingot_${TIER_INGOT[Math.min(5, tier)]}`, qty: 2 + Math.floor(tier / 2) },
        { item: tier >= 3 ? `it_gem_${['topaz', 'ruby', 'sapphire', 'opal', 'obsidian', 'diamond'][tier - 3] ?? 'topaz'}` : 'it_misc_salt', qty: tier >= 3 ? 1 : 2 },
        { item: 'it_comp_ward_oil', qty: 1 },
      ],
      skill: { id: 'smithing', level: Math.min(10, tier + 1) },
      note: 'Upgrade material for armour.',
    });
  }

  /* --------------------------------------------------------- accessories */
  const accRecipes: [string, StationId, SkillId, { item: string; qty: number }[], number][] = [
    ['it_acc_focus_band', 'loom', 'weaving', [{ item: 'it_comp_silk_thread', qty: 2 }, { item: 'it_gem_topaz', qty: 1 }], 2],
    ['it_acc_iron_band', 'forge', 'smithing', [{ item: 'it_comp_ingot_iron', qty: 1 }, { item: 'it_comp_copper_wire', qty: 1 }], 2],
    ['it_acc_ward_charm', 'loom', 'weaving', [{ item: 'it_comp_weave_thread', qty: 1 }, { item: 'it_core_weave_core', qty: 1 }], 3],
    ['it_acc_quick_cuff', 'loom', 'weaving', [{ item: 'it_comp_silk_thread', qty: 3 }, { item: 'it_part_gale_a', qty: 1 }], 3],
    ['it_acc_vital_pendant', 'alchemyTable', 'alchemy', [{ item: 'it_core_weave_core', qty: 1 }, { item: 'it_herb_sunblossom', qty: 2 }], 3],
    ['it_acc_crit_lens', 'workbench', 'foraging', [{ item: 'it_comp_glass_lens', qty: 1 }, { item: 'it_gem_topaz', qty: 1 }], 4],
    ['it_acc_ember_heart', 'forge', 'smithing', [{ item: 'it_part_ember_b', qty: 1 }, { item: 'it_comp_ingot_silver', qty: 1 }], 5],
    ['it_acc_storm_ribbon', 'loom', 'weaving', [{ item: 'it_comp_star_thread', qty: 1 }, { item: 'it_part_volt_b', qty: 1 }], 6],
    ['it_acc_oracle_bead', 'loom', 'weaving', [{ item: 'it_comp_star_thread', qty: 2 }, { item: 'it_core_bright_core', qty: 1 }], 7],
    ['it_acc_warden_crest', 'forge', 'smithing', [{ item: 'it_comp_ingot_starsteel', qty: 2 }, { item: 'it_core_deep_core', qty: 1 }, { item: 'it_comp_moon_thread', qty: 1 }], 9],
    ['it_acc_loom_thread_ring', 'loom', 'weaving', [{ item: 'it_core_mythic_thread', qty: 1 }, { item: 'it_comp_moon_thread', qty: 2 }, { item: 'it_gem_diamond', qty: 1 }], 10],
    ['it_acc_gale_whistle', 'workbench', 'foraging', [{ item: 'it_comp_plank_glowwood', qty: 1 }, { item: 'it_part_gale_a', qty: 2 }], 4],
  ];
  for (const [item, station, skill, inputs, level] of accRecipes) {
    add({ station, result: { item, qty: 1 }, inputs, skill: { id: skill, level } });
  }

  return out;
}
