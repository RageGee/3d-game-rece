/**
 * Item factory — weapons, armour, accessories, tools, sigils, consumables,
 * materials, components, food, upgrades and quest items (~360 records).
 * Every category feeds the crafting, shop and loot systems.
 */
import type { ItemDef, ItemCategory, SkillId, StatKey, WeaponClass, Rarity } from '../../../src/content/schema.ts';

const TIER_PREFIX = ['Worn', 'Common', 'Fine', 'Tempered', 'Runed', 'Sovereign'];

function it(def: Partial<ItemDef> & { id: string; name: string; category: ItemCategory }): ItemDef {
  const price = def.price ?? 50;
  return {
    tier: def.tier ?? 1,
    rarity: def.rarity ?? 'common',
    price,
    sellPrice: def.sellPrice ?? Math.max(1, Math.floor(price * 0.45)),
    description: def.description ?? '',
    stackable: def.stackable ?? true,
    art: def.art ?? { icon: def.category },
    ...def,
  } as ItemDef;
}

export function buildItems(): ItemDef[] {
  const items: ItemDef[] = [];

  /* ------------------------------------------------------------ weapons */
  const weaponClasses: { cls: WeaponClass; word: string; bias: Partial<Record<StatKey | 'acc', number>>; blurb: string }[] = [
    { cls: 'blade', word: 'Blade', bias: { atk: 1 }, blurb: 'balanced edge' },
    { cls: 'greatblade', word: 'Greatblade', bias: { atk: 1.3, spd: -0.25 }, blurb: 'slow, crushing arc' },
    { cls: 'dagger', word: 'Dagger', bias: { atk: 0.8, spd: 0.3 }, blurb: 'quick, accurate strikes' },
    { cls: 'spear', word: 'Spear', bias: { atk: 1.05 }, blurb: 'long reach, true aim' },
    { cls: 'staff', word: 'Staff', bias: { spatk: 1.25, atk: 0.5 }, blurb: 'channelled force' },
    { cls: 'bow', word: 'Bow', bias: { spatk: 0.8, atk: 0.9, spd: 0.15 }, blurb: 'patient ranged pressure' },
    { cls: 'hammer', word: 'Hammer', bias: { atk: 1.35, acc: -0.1 }, blurb: 'brute concussive force' },
    { cls: 'talisman', word: 'Talisman', bias: { spatk: 1.15, spdef: 0.3 }, blurb: 'woven sigil-focus' },
  ];
  for (const w of weaponClasses) {
    for (let tier = 1; tier <= 6; tier++) {
      const base = 10 + tier * 8;
      const stats: Partial<Record<StatKey, number>> = {};
      for (const [k, mult] of Object.entries(w.bias)) {
        if (typeof mult !== 'number' || k === 'acc') continue;
        stats[k as StatKey] = Math.max(2, Math.round(base * mult * (mult < 0 ? 1 : 1)));
      }
      items.push(it({
        id: `it_wpn_${w.cls}_t${tier}`,
        name: `${TIER_PREFIX[tier - 1]} ${w.word}`,
        category: 'weapon', tier, rarity: (tier <= 2 ? 'common' : tier <= 4 ? 'uncommon' : tier === 5 ? 'rare' : 'epic') as Rarity,
        slot: 'weapon', weaponClass: w.cls, stats,
        combat: { crit: tier >= 4 ? 3 : 0, accuracy: Math.round((w.bias.acc ?? 0) * 10) },
        price: 150 * tier * tier,
        description: `A ${w.blurb} — tier ${tier} weapon.`,
        stackable: false,
      }));
    }
  }

  /* ------------------------------------------------------------- armour */
  const armorClasses: { cls: 'light' | 'medium' | 'heavy'; word: string; blurb: string }[] = [
    { cls: 'light', word: 'Raiment', blurb: 'unburdened cloth-and-leather' },
    { cls: 'medium', word: 'Hauberk', blurb: 'balanced mail' },
    { cls: 'heavy', word: 'Bulwark', blurb: 'plate-built bulwark' },
  ];
  for (const a of armorClasses) {
    for (let tier = 1; tier <= 6; tier++) {
      const def = 8 + tier * 7;
      const hp = 4 + tier * 6;
      items.push(it({
        id: `it_arm_${a.cls}_t${tier}`,
        name: `${TIER_PREFIX[tier - 1]} ${a.word}`,
        category: 'armor', tier, rarity: (tier <= 2 ? 'common' : tier <= 4 ? 'uncommon' : tier === 5 ? 'rare' : 'epic') as Rarity,
        slot: 'armor', armorClass: a.cls,
        stats: { def, hp, spdef: a.cls === 'light' ? Math.round(def * 0.4) : a.cls === 'medium' ? Math.round(def * 0.3) : Math.round(def * 0.2) },
        price: 130 * tier * tier,
        description: `${a.cls === 'light' ? 'Light' : a.cls === 'medium' ? 'Medium' : 'Heavy'} protection, tier ${tier}.`,
        stackable: false,
      }));
    }
  }

  /* --------------------------------------------------------- accessories */
  const accs: { id: string; name: string; stats: Partial<Record<StatKey, number>>; combat?: { crit?: number; accuracy?: number; evade?: number }; tier: number; desc: string }[] = [
    { id: 'focus_band', name: 'Focus Band', stats: { spatk: 10 }, tier: 1, desc: 'Steadies the mind; +10 Special Attack.' },
    { id: 'iron_band', name: 'Iron Band', stats: { atk: 10 }, tier: 1, desc: 'Keeps the arm honest; +10 Attack.' },
    { id: 'ward_charm', name: 'Ward Charm', stats: { def: 8, spdef: 8 }, tier: 1, desc: 'A knotted ward; +8 Defence and Special Defence.' },
    { id: 'quick_cuff', name: 'Quick Cuff', stats: { spd: 10 }, tier: 1, desc: 'Light stitching; +10 Speed.' },
    { id: 'vital_pendant', name: 'Vital Pendant', stats: { hp: 25 }, tier: 1, desc: 'Warm to the touch; +25 HP.' },
    { id: 'crit_lens', name: 'Crit Lens', stats: {}, combat: { crit: 6 }, tier: 2, desc: 'Sharpens timing; +6% critical rate.' },
    { id: 'aim_lens', name: 'Aim Lens', stats: {}, combat: { accuracy: 8 }, tier: 2, desc: 'Corrects drift; +8 accuracy.' },
    { id: 'feather_tread', name: 'Feather Tread', stats: {}, combat: { evade: 6 }, tier: 2, desc: 'Light step; +6% evasion.' },
    { id: 'sage_coil', name: 'Sage Coil', stats: { spatk: 16, spdef: 8 }, tier: 2, desc: 'Coiled thought; +16 Special Attack.' },
    { id: 'berserker_tooth', name: 'Berserker Tooth', stats: { atk: 18, def: -6 }, tier: 2, desc: 'A fang that wants blood; +18 Attack, −6 Defence.' },
    { id: 'tidecall_ring', name: 'Tidecall Ring', stats: { spdef: 14, hp: 12 }, tier: 3, desc: 'Cool silver; +14 Special Defence, +12 HP.' },
    { id: 'ember_heart', name: 'Ember Heart', stats: { atk: 12, spatk: 12 }, tier: 3, desc: 'A coal that never dies; +12 Attack and Special Attack.' },
    { id: 'glacier_eye', name: 'Glacier Eye', stats: { spdef: 16, def: 8 }, tier: 3, desc: 'Cold and patient; +16 Special Defence.' },
    { id: 'storm_ribbon', name: 'Storm Ribbon', stats: { spd: 18, hp: 8 }, tier: 3, desc: 'Crackles when worn; +18 Speed.' },
    { id: 'bulwark_sigil', name: 'Bulwark Sigil', stats: { def: 18, hp: 15 }, tier: 3, desc: 'A plate of woven resolve; +18 Defence.' },
    { id: 'duelist_pin', name: 'Duelist Pin', stats: { atk: 10, spd: 10 }, combat: { crit: 4 }, tier: 3, desc: 'For those who finish fights; +10 Attack/Speed, +4% crit.' },
    { id: 'oracle_bead', name: 'Oracle Bead', stats: { spatk: 20, spdef: 10 }, tier: 4, desc: 'It hums with old answers; +20 Special Attack.' },
    { id: 'golem_buckle', name: 'Golem Buckle', stats: { def: 22, hp: 20, spd: -6 }, tier: 4, desc: 'Heavy as a promise; +22 Defence, +20 HP, −6 Speed.' },
    { id: 'night_silk', name: 'Night Silk', stats: { spd: 16, spatk: 12 }, tier: 4, desc: 'Moves before you do; +16 Speed, +12 Special Attack.' },
    { id: 'sun_pendant', name: 'Sun Pendant', stats: { hp: 30, spdef: 12 }, tier: 4, desc: 'Stores daylight; +30 HP, +12 Special Defence.' },
    { id: 'duel_charm', name: 'Duel Charm', stats: { atk: 16, def: 10 }, combat: { crit: 5 }, tier: 4, desc: 'Settles arguments; +16 Attack, +10 Defence, +5% crit.' },
    { id: 'threads_of_glass', name: 'Threads of Glass', stats: { spatk: 18, spd: 12 }, tier: 5, desc: 'Beautiful and dangerous; +18 Special Attack, +12 Speed.' },
    { id: 'titan_band', name: 'Titan Band', stats: { atk: 22, hp: 25, def: 8 }, tier: 5, desc: 'For hands that carry worlds; +22 Attack, +25 HP.' },
    { id: 'mirror_shard', name: 'Mirror Shard', stats: { spdef: 24, def: 12 }, combat: { evade: 4 }, tier: 5, desc: 'Throws malice back; +24 Special Defence.' },
    { id: 'swift_idol', name: 'Swift Idol', stats: { spd: 24, atk: 8 }, tier: 5, desc: 'Never still; +24 Speed.' },
    { id: 'aether_loop', name: 'Aether Loop', stats: { spatk: 24, spdef: 14, hp: 15 }, tier: 6, desc: 'A circle of thinning sky; +24 Special Attack, +14 Special Defence.' },
    { id: 'warden_crest', name: 'Warden Crest', stats: { def: 20, spdef: 20, hp: 25 }, tier: 6, desc: 'Issued to those who hold seals; +20 Defence/Special Defence, +25 HP.' },
    { id: 'fray_talisman', name: 'Fray Talisman', stats: { atk: 18, spatk: 18, spd: 12, def: -8 }, tier: 6, desc: 'It itches at the edges; +18 Attack/Special Attack, −8 Defence.' },
    { id: 'loom_thread_ring', name: 'Loom Thread Ring', stats: { hp: 40, atk: 10, spatk: 10, def: 10, spdef: 10, spd: 10 }, tier: 6, desc: 'A single thread of the Loom; all stats +10, +40 HP.' },
    { id: 'gale_whistle', name: 'Gale Whistle', stats: { spd: 14, spdef: 8 }, tier: 2, desc: 'Whistles back the wind; +14 Speed.' },
    { id: 'sturdy_band', name: 'Sturdy Band', stats: { def: 12, hp: 10 }, tier: 1, desc: 'Plain and dependable; +12 Defence, +10 HP.' },
    { id: 'mystic_ribbon', name: 'Mystic Ribbon', stats: { spatk: 12, spdef: 6 }, tier: 2, desc: 'Tied in a lucky knot; +12 Special Attack.' },
    { id: 'hunter_whet', name: 'Hunter Whetstone', stats: { atk: 12, spd: 6 }, combat: { crit: 3 }, tier: 2, desc: 'Keeps an edge keen; +12 Attack, +3% crit.' },
    { id: 'shell_charm', name: 'Shell Charm', stats: { def: 10, spdef: 10 }, tier: 1, desc: 'A tide-polished ward; +10 Defence and Special Defence.' },
    { id: 'lantern_orb', name: 'Lantern Orb', stats: { spatk: 8, hp: 15 }, tier: 1, desc: 'Glows when danger is near; +8 Special Attack, +15 HP.' },
    { id: 'rime_charm', name: 'Rime Charm', stats: { spdef: 12, def: 6 }, tier: 2, desc: 'Never melts; +12 Special Defence.' },
    { id: 'sand_stride', name: 'Sand Stride', stats: { spd: 12, def: 4 }, tier: 2, desc: 'Walks as if the dunes were flat; +12 Speed.' },
    { id: 'deep_pearl', name: 'Deep Pearl', stats: { hp: 20, spdef: 12 }, tier: 3, desc: 'Pressure-forged; +20 HP, +12 Special Defence.' },
    { id: 'cinder_loop', name: 'Cinder Loop', stats: { atk: 14, spatk: 8 }, combat: { crit: 4 }, tier: 3, desc: 'Warm iron; +14 Attack, +4% crit.' },
    { id: 'star_thread', name: 'Star Thread Bracelet', stats: { spatk: 14, spd: 10 }, tier: 4, desc: 'Woven under a clear sky; +14 Special Attack, +10 Speed.' },
    { id: 'echo_bell', name: 'Echo Bell', stats: { spdef: 14, hp: 18 }, tier: 3, desc: 'Rings once for every friend; +14 Special Defence, +18 HP.' },
    { id: 'sovereign_signet', name: 'Sovereign Signet', stats: { atk: 15, spatk: 15, def: 10, spdef: 10 }, tier: 6, desc: 'Authority in gold; +15 Attack/Special Attack, +10 Defence/Special Defence.' },
  ];
  for (const a of accs) {
    items.push(it({
      id: `it_acc_${a.id}`, name: a.name, category: 'accessory', tier: a.tier,
      rarity: (a.tier <= 2 ? 'common' : a.tier <= 4 ? 'uncommon' : 'rare') as Rarity,
      slot: 'accessory', stats: a.stats, combat: a.combat,
      price: 200 * a.tier * a.tier, description: a.desc, stackable: false,
    }));
  }

  /* --------------------------------------------------------------- tools */
  const toolKits: { skill: SkillId; word: string; names: [string, string, string] }[] = [
    { skill: 'logging', word: 'axe', names: ['Hand Axe', 'Felling Axe', 'Greatwood Axe'] },
    { skill: 'mining', word: 'pick', names: ['Stone Pick', 'Riveted Pick', 'Starfall Pick'] },
    { skill: 'herbalism', word: 'sickle', names: ['Bent Sickle', 'Reaping Sickle', 'Moonsickle'] },
    { skill: 'foraging', word: 'kit', names: ['Wicker Basket', 'Forager Pouch', 'Hunter Kit'] },
    { skill: 'fishing', word: 'rod', names: ['Reed Rod', 'Braided Rod', 'Tidewalker Rod'] },
    { skill: 'cooking', word: 'pan', names: ['Dented Skillet', 'Chef Pan', 'Emberheart Pan'] },
    { skill: 'smithing', word: 'hammer', names: ['Ball Hammer', 'Forge Hammer', 'Anvilheart'] },
    { skill: 'weaving', word: 'needle', names: ['Bone Needle', 'Loom Needle', 'Threadstaff'] },
    { skill: 'alchemy', word: 'flask', names: ['Clay Flask', 'Alembic', 'Philosopher Flask'] },
  ];
  for (const t of toolKits) {
    for (let tier = 1; tier <= 3; tier++) {
      items.push(it({
        id: `it_tool_${t.skill}_t${tier}`,
        name: t.names[tier - 1],
        category: 'tool', tier,
        rarity: (tier === 1 ? 'common' : tier === 2 ? 'uncommon' : 'rare') as Rarity,
        gatherSkill: t.skill, gatherPower: 8 + tier * 9,
        price: 90 * tier * tier + 60,
        description: `${t.skill.charAt(0).toUpperCase() + t.skill.slice(1)} tool, tier ${tier} (+${8 + tier * 9} gathering power).`,
        stackable: false,
      }));
    }
  }

  /* -------------------------------------------------------------- sigils */
  const sigils: { id: string; name: string; bonus: number; tier: number; rarity: Rarity; price: number; desc: string }[] = [
    { id: 'crude', name: 'Crude Weave Sigil', bonus: 12, tier: 1, rarity: 'common', price: 120, desc: 'A hasty knot of thread. Weak binding, but honest.' },
    { id: 'woven', name: 'Woven Sigil', bonus: 28, tier: 1, rarity: 'common', price: 300, desc: 'Properly loomed; a dependable bind.' },
    { id: 'fine', name: 'Fine Sigil', bonus: 45, tier: 2, rarity: 'uncommon', price: 700, desc: 'Tight weave, bright thread — strong binding.' },
    { id: 'master', name: 'Master Sigil', bonus: 62, tier: 3, rarity: 'rare', price: 1500, desc: 'A master\'s knot; holds even restless weaves.' },
    { id: 'sovereign', name: 'Sovereign Sigil', bonus: 80, tier: 4, rarity: 'rare', price: 3200, desc: 'Loom-blessed thread that will not slip.' },
    { id: 'echo', name: 'Echo Sigil', bonus: 100, tier: 5, rarity: 'epic', price: 7000, desc: 'Sings the creature\'s own thread back to it. Needed for legendaries.' },
    { id: 'prism', name: 'Prism Sigil', bonus: 55, tier: 3, rarity: 'rare', price: 2200, desc: 'Never breaks on a failed bind — reusable once.' },
  ];
  for (const s of sigils) {
    items.push(it({
      id: `it_sigil_${s.id}`, name: s.name, category: 'sigil', tier: s.tier, rarity: s.rarity,
      price: s.price, effects: [{ op: 'captureBonus', bonus: s.bonus }],
      description: s.desc, stackable: true,
    }));
  }

  /* --------------------------------------------------------- consumables */
  const potions: [string, string, number, number][] = [
    ['mending_tonic', 'Mending Tonic', 60, 60],
    ['greater_tonic', 'Greater Tonic', 160, 220],
    ['superior_tonic', 'Superior Tonic', 350, 520],
    ['whole_tonic', 'Whole Tonic', 9999, 1400],
  ];
  for (const [id, name, heal, price] of potions) {
    items.push(it({
      id: `it_pot_${id}`, name, category: 'consumable', tier: id === 'mending_tonic' ? 1 : id === 'greater_tonic' ? 2 : id === 'superior_tonic' ? 4 : 6,
      price, effects: [{ op: 'heal', amount: heal }],
      description: heal >= 9999 ? 'Restores one creature to full HP.' : `Restores ${heal} HP.`,
    }));
  }
  const cures: [string, string, string][] = [
    ['salve', 'Scorch Salve', 'scorch'],
    ['antitoxin', 'Antitoxin', 'toxin'],
    ['thaw_draught', 'Thaw Draught', 'frost'],
    ['wake_tonic', 'Wake Tonic', 'lull'],
    ['focus_salt', 'Focus Salt', 'frenzy'],
    ['shock_charm', 'Shock Charm', 'static'],
    ['panacea', 'Panacea', 'all'],
  ];
  for (const [id, name, status] of cures) {
    items.push(it({
      id: `it_cure_${id}`, name, category: 'consumable',
      tier: status === 'all' ? 4 : 1, price: status === 'all' ? 400 : 80,
      effects: [{ op: 'cure', status: status as 'all' }],
      description: status === 'all' ? 'Cures every status condition.' : `Cures ${status}.`,
    }));
  }
  items.push(
    it({ id: 'it_pot_ether', name: 'Ether', category: 'consumable', tier: 3, price: 600, effects: [{ op: 'restorePP', amount: 10 }], description: 'Restores 10 PP to one technique.' }),
    it({ id: 'it_pot_elixir', name: 'Elixir', category: 'consumable', tier: 5, price: 1600, effects: [{ op: 'restorePP', amount: 99 }], description: 'Restores all PP to one technique.' }),
    it({ id: 'it_pot_revive', name: 'Revive Tonic', category: 'consumable', tier: 3, price: 900, effects: [{ op: 'revive', frac: 0.5 }], description: 'Revives a fainted creature at half HP.' }),
    it({ id: 'it_pot_greater_revive', name: 'Greater Revive', category: 'consumable', tier: 5, price: 2400, effects: [{ op: 'revive', frac: 1 }], description: 'Revives a fainted creature at full HP.' }),
    it({ id: 'it_pot_smoke', name: 'Smoke Capsule', category: 'consumable', tier: 1, price: 40, effects: [{ op: 'escape' }], description: 'Escapes a wild battle instantly.' }),
    it({ id: 'it_pot_exp', name: 'Insight Charm', category: 'consumable', tier: 2, price: 500, effects: [{ op: 'expBoost', mult: 1.5, battles: 3 }], description: '+50% experience for the next 3 battles.' }),
    it({ id: 'it_pot_exp2', name: 'Deep Insight Charm', category: 'consumable', tier: 4, price: 1400, effects: [{ op: 'expBoost', mult: 2, battles: 3 }], description: '+100% experience for the next 3 battles.' }),
    it({ id: 'it_pot_bait', name: 'Honey Drop', category: 'consumable', tier: 1, price: 60, effects: [{ op: 'captureBonus', bonus: 30 }], description: 'Next capture attempt gains +30 binding.' }),
    it({ id: 'it_pot_lure', name: 'Thread Lure', category: 'consumable', tier: 3, price: 350, effects: [{ op: 'captureBonus', bonus: 55 }], description: 'Next capture attempt gains +55 binding.' }),
    it({ id: 'it_pot_skill', name: "Gatherer's Focus", category: 'consumable', tier: 2, price: 300, effects: [{ op: 'skillXp', skill: 'foraging', amount: 100 }], description: 'Grants 100 gathering XP to the matching skill on use in the field.' }),
  );
  const buffs: [string, string, StatKey][] = [
    ['might', 'Might Powder', 'atk'],
    ['ward', 'Ward Powder', 'def'],
    ['swiftness', 'Swift Incense', 'spd'],
    ['clarity', 'Clarity Sand', 'spatk'],
    ['resist', 'Ward Incense', 'spdef'],
  ];
  for (const [id, name, stat] of buffs) {
    items.push(it({
      id: `it_buff_${id}`, name, category: 'consumable', tier: 2, price: 180,
      effects: [{ op: 'battleBuff', stat, stages: 2 }],
      description: `Raises the user's ${stat} two stages in battle.`,
    }));
  }

  /* ------------------------------------------------------------ materials */
  const ores: [string, string, number][] = [
    ['copper', 'Copper Ore', 1], ['iron', 'Iron Ore', 1], ['silver', 'Silver Ore', 2],
    ['mythril', 'Mythril Ore', 3], ['starsteel', 'Starsteel Ore', 4], ['emberium', 'Emberium Ore', 5],
  ];
  for (const [id, name, tier] of ores) {
    items.push(it({ id: `it_ore_${id}`, name, category: 'material', tier, rarity: tier >= 4 ? 'rare' : 'common', price: 20 * tier * tier, description: 'Raw ore, ready for the forge.' }));
  }
  const woods: [string, string, number][] = [
    ['pine', 'Pine Log', 1], ['oak', 'Oak Log', 1], ['ironbark', 'Ironbark Log', 2],
    ['blackwood', 'Blackwood Log', 3], ['sunbleached', 'Sunbleached Wood', 2], ['glowwood', 'Glowwood Log', 4],
  ];
  for (const [id, name, tier] of woods) {
    items.push(it({ id: `it_wood_${id}`, name, category: 'material', tier, rarity: tier >= 4 ? 'rare' : 'common', price: 15 * tier * tier, description: 'Seasoned timber with character.' }));
  }
  const herbs: [string, string, number][] = [
    ['dewleaf', 'Dewleaf', 1], ['sunblossom', 'Sunblossom', 1], ['duskbell', 'Duskbell', 2],
    ['frostwort', 'Frostwort', 2], ['cinderbloom', 'Cinderbloom', 3], ['marshreed', 'Marsh Reed', 1],
    ['duneneedle', 'Dune Needle', 2], ['moonthistle', 'Moon Thistle', 4],
  ];
  for (const [id, name, tier] of herbs) {
    items.push(it({ id: `it_herb_${id}`, name, category: 'material', tier, rarity: tier >= 4 ? 'rare' : 'common', price: 12 * tier * tier, description: 'A fragrant reagent for alchemy and cooking.' }));
  }
  const fungi: [string, string, number][] = [
    ['cap', 'Brown Cap', 1], ['glowcap', 'Glowcap', 2], ['stonefungus', 'Stone Fungus', 3], ['voidcap', 'Void Cap', 4],
  ];
  for (const [id, name, tier] of fungi) {
    items.push(it({ id: `it_fungus_${id}`, name, category: 'material', tier, rarity: tier >= 3 ? 'uncommon' : 'common', price: 14 * tier * tier, description: 'Fungal reagent.' }));
  }
  const fish: [string, string, number][] = [
    ['river', 'River Trout', 1], ['silverfin', 'Silverfin', 1], ['reeffin', 'Reef Fin', 2],
    ['stormcod', 'Storm Cod', 3], ['glacialchar', 'Glacial Char', 3], ['embereel', 'Ember Eel', 4],
  ];
  for (const [id, name, tier] of fish) {
    items.push(it({ id: `it_fish_${id}`, name, category: 'material', tier, rarity: tier >= 3 ? 'uncommon' : 'common', price: 18 * tier * tier, description: 'Fresh catch — cooks well.' }));
  }
  const berries: [string, string][] = [['sweetberry', 'Sweetberry'], ['sunroot', 'Sunroot'], ['kelp', 'Kelp Strand'], ['shell', 'Shell Fragment'], ['salt', 'Salt Crystal'], ['scrap', 'Scrap Metal'], ['glass', 'Glass Shard'], ['resin', 'Resin Clump']];
  for (const [id, name] of berries) {
    items.push(it({ id: `it_misc_${id}`, name, category: 'material', tier: 1, price: 10, description: 'Common natural material.' }));
  }
  const gems: [string, string, number][] = [
    ['topaz', 'Topaz', 2], ['ruby', 'Ruby', 3], ['sapphire', 'Sapphire', 3],
    ['opal', 'Opal', 4], ['obsidian', 'Obsidian', 4], ['diamond', 'Diamond', 5],
  ];
  for (const [id, name, tier] of gems) {
    items.push(it({ id: `it_gem_${id}`, name, category: 'material', tier, rarity: tier >= 4 ? 'rare' : 'uncommon', price: 120 * tier, description: 'A cut-worthy gemstone.' }));
  }
  /* monster parts — two per elemental type + universal hide/fang/claw/feather/silk/core */
  const partNames: Record<string, [string, string]> = {
    ember: ['Scorch Gland', 'Ember Essence'],
    tidal: ['Brine Sac', 'Tidal Essence'],
    verdant: ['Sap Node', 'Verdant Essence'],
    stone: ['Rock Plate', 'Stone Essence'],
    gale: ['Quill Fan', 'Gale Essence'],
    frost: ['Rime Shard', 'Frost Essence'],
    volt: ['Spark Sac', 'Volt Essence'],
    umbral: ['Gloom Patch', 'Umbral Essence'],
    lumen: ['Light Vial', 'Lumen Essence'],
    toxin: ['Venom Sac', 'Toxin Essence'],
    alloy: ['Alloy Scrap', 'Alloy Essence'],
    wisp: ['Echo Gauze', 'Wisp Essence'],
    psyche: ['Dream Node', 'Psyche Essence'],
    brawl: ['Sinew Knot', 'Brawl Essence'],
    drake: ['Wyrm Scale', 'Drake Essence'],
    beast: ['Wild Fang', 'Beast Essence'],
    chitin: ['Chitin Plate', 'Chitin Essence'],
    mystic: ['Charm Ribbon', 'Mystic Essence'],
  };
  for (const [type, [a, b]] of Object.entries(partNames)) {
    items.push(it({ id: `it_part_${type}_a`, name: a, category: 'material', tier: 2, rarity: 'uncommon', price: 55, description: `A ${type} creature's ${a.toLowerCase()}.` }));
    items.push(it({ id: `it_part_${type}_b`, name: b, category: 'material', tier: 3, rarity: 'rare', price: 160, description: `Condensed ${type} essence.` }));
  }
  const hides: [string, string, number][] = [
    ['hide', 'Beast Hide', 1], ['thickhide', 'Thick Hide', 2], ['ancient_hide', 'Ancient Hide', 4],
    ['claw', 'Sharp Claw', 1], ['fang', 'Sharp Fang', 1], ['horn', 'Hardened Horn', 2],
    ['feather', 'Bright Feather', 1], ['silk', 'Weave Silk', 2],
  ];
  for (const [id, name, tier] of hides) {
    items.push(it({ id: `it_part_${id}`, name, category: 'material', tier, rarity: tier >= 4 ? 'rare' : 'common', price: 20 * tier * tier, description: 'Harvested monster material.' }));
  }
  const cores: [string, string, number, Rarity][] = [
    ['weave_core', 'Weave Core', 1, 'uncommon'],
    ['bright_core', 'Bright Core', 3, 'rare'],
    ['deep_core', 'Deep Core', 4, 'epic'],
    ['mythic_thread', 'Mythic Thread', 5, 'legendary'],
  ];
  for (const [id, name, tier, rarity] of cores) {
    items.push(it({ id: `it_core_${id}`, name, category: 'material', tier, rarity, price: 300 * tier, description: 'A knot of raw weave — prized by smiths and sages.' }));
  }

  /* ----------------------------------------------------------- components */
  const ingotNames: [string, string][] = [['copper', 'Copper Ingot'], ['iron', 'Iron Ingot'], ['silver', 'Silver Ingot'], ['mythril', 'Mythril Ingot'], ['starsteel', 'Starsteel Ingot'], ['emberium', 'Emberium Ingot']];
  ingotNames.forEach(([ore, name], i) => {
    items.push(it({ id: `it_comp_ingot_${ore}`, name, category: 'component', tier: i + 1, price: 60 * (i + 1) * (i + 1), description: 'Refined metal ready for crafting.' }));
  });
  const plankNames: [string, string][] = [['pine', 'Pine Plank'], ['oak', 'Oak Plank'], ['ironbark', 'Ironbark Plank'], ['blackwood', 'Blackwood Plank'], ['sunbleached', 'Sunbleached Plank'], ['glowwood', 'Glowwood Plank']];
  plankNames.forEach(([wood, name], i) => {
    items.push(it({ id: `it_comp_plank_${wood}`, name, category: 'component', tier: i + 1, price: 40 * (i + 1) * (i + 1), description: 'Smooth, worked timber.' }));
  });
  const moreComps: [string, string, number][] = [
    ['leather', 'Cured Leather', 1], ['reinforced_leather', 'Reinforced Leather', 3], ['dragonscale_cloth', 'Scalecloth', 5],
    ['silk_thread', 'Silk Thread', 1], ['weave_thread', 'Weave Thread', 2], ['star_thread', 'Star Thread', 4], ['moon_thread', 'Moon Thread', 5],
    ['combat_oil', 'Combat Oil', 2], ['sharpen_oil', 'Sharpen Oil', 2], ['ward_oil', 'Ward Oil', 3],
    ['glow_powder', 'Glow Powder', 1], ['impact_powder', 'Impact Powder', 2], ['quiet_powder', 'Quiet Powder', 3],
    ['glass_lens', 'Glass Lens', 2], ['focus_lens', 'Focus Lens', 4],
    ['resin_paste', 'Resin Paste', 1], ['bone_paste', 'Bone Paste', 2],
    ['copper_wire', 'Copper Wire', 1], ['silver_wire', 'Silver Wire', 3],
  ];
  for (const [id, name, tier] of moreComps) {
    items.push(it({ id: `it_comp_${id}`, name, category: 'component', tier, rarity: tier >= 4 ? 'rare' : 'common', price: 50 * tier * tier, description: 'A processed crafting component.' }));
  }

  /* ----------------------------------------------------------------- food */
  const meals: [string, string, Partial<Record<StatKey, number>>, number, string][] = [
    ['grilled_fish', 'Grilled River Fish', { hp: 10 }, 40, 'Simple, hot, restorative.'],
    ['fish_pie', 'Fish Pie', { hp: 18, def: 1 }, 90, 'Flaky crust, generous filling.'],
    ['storm_stew', 'Storm Stew', { hp: 22, spdef: 1 }, 140, 'Peppered to warm the bones.'],
    ['ember_skewer', 'Ember Skewer', { atk: 1 }, 80, 'Charred at the edges, deliberately.'],
    ['sun_salad', 'Sun Salad', { spd: 1 }, 70, 'Crunchy, bright, fast.'],
    ['dune_couscous', 'Dune Couscous', { def: 1 }, 85, 'Travel food that sticks to ribs.'],
    ['glacier_sorbet', 'Glacier Sorbet', { spdef: 1 }, 95, 'Sweet cold that sharpens focus.'],
    ['marsh_gumbo', 'Marsh Gumbo', { hp: 16, atk: 1 }, 130, 'Thick enough to stand a spoon in.'],
    ['mushroom_risotto', 'Mushroom Risotto', { spatk: 1 }, 110, 'Earthy and quiet.'],
    ['glowcap_lantern', 'Glowcap Broth', { spdef: 1, hp: 10 }, 120, 'It glows faintly. It tastes fine.'],
    ['berry_tart', 'Berry Tart', { spd: 1, hp: 8 }, 75, 'Sweet enough to forgive.'],
    ['hunter_stew', 'Hunter Stew', { atk: 1, def: 1 }, 160, 'For long days and longer walks.'],
    ['weaver_biscuit', 'Weaver Biscuit', { hp: 12 }, 50, 'Stamped with a knot pattern.'],
    ['kebab_spiced', 'Spiced Kebab', { atk: 1, spd: 1 }, 150, 'Heat and hurry.'],
    ['cream_of_frost', 'Frost Cream', { spdef: 1, spatk: 1 }, 150, 'Whipped to impossible peaks.'],
    ['saltfish_board', 'Saltfish Board', { def: 1, hp: 10 }, 95, 'Keeps for weeks; tastes like the coast.'],
    ['kelp_roll', 'Kelp Roll', { spd: 1, spdef: 1 }, 105, 'Brisk and green.'],
    ['royal_feast', 'Sovereign Feast', { atk: 1, def: 1, spatk: 1, spdef: 1, spd: 1, hp: 30 }, 600, 'A table-fit-for-a-warden spread.'],
    ['midnight_mooncake', 'Midnight Mooncake', { spatk: 2 }, 260, 'Baked under a waning moon.'],
    ['cinder_cake', 'Cinder Cake', { atk: 2 }, 250, 'Warm all the way through.'],
    ['tidebroth', 'Tide Broth', { spdef: 2 }, 240, 'Salt, depth, patience.'],
    ['verdant_wrap', 'Verdant Wrap', { def: 2, hp: 15 }, 230, 'Leaves and grain, tightly rolled.'],
    ['gale_meringue', 'Gale Meringue', { spd: 2 }, 250, 'So light it barely lands.'],
    ['stone_hardbread', 'Stone Hardbread', { def: 2 }, 200, 'You will not finish it quickly.'],
    ['night_broth', 'Night Broth', { spatk: 1, spdef: 1 }, 170, 'Dark, rich, restful.'],
    ['lumen_custard', 'Lumen Custard', { spdef: 2, hp: 20 }, 270, 'Glows when you stir it.'],
    ['beast_jerky', 'Beast Jerky', { atk: 1, hp: 15 }, 145, 'Chewy companionship.'],
    ['chitin_crunch', 'Chitin Crunch', { def: 1, spd: 1 }, 140, 'Nutty, allegedly.'],
    ['mystic_macaron', 'Mystic Macaron', { spatk: 1, spd: 1 }, 190, 'The filling keeps changing colour.'],
    ['hearty_lasagna', 'Hearty Lasagna', { hp: 25, def: 1 }, 320, 'Layers of comfort.'],
  ];
  for (const [id, name, buffsMap, price, desc] of meals) {
    const buffs = Object.entries(buffsMap).map(([stat, stages]) => ({ stat: stat as StatKey, stages: stages as number }));
    items.push(it({
      id: `it_food_${id}`, name, category: 'food', tier: Math.min(6, Math.ceil(price / 110)),
      rarity: price >= 300 ? 'rare' : price >= 150 ? 'uncommon' : 'common',
      price, description: desc,
      effects: [{ op: 'heal', amount: Math.round(price / 6) }],
      food: { buffs, durationTurns: 6 },
    }));
  }

  /* ------------------------------------------------------------- upgrades */
  for (let tier = 1; tier <= 6; tier++) {
    items.push(it({
      id: `it_up_weapon_t${tier}`, name: `${TIER_PREFIX[tier - 1]} Whetstone`, category: 'upgrade', tier,
      rarity: tier >= 5 ? 'rare' : 'uncommon', price: 250 * tier * tier,
      upgradeFor: 'weapon',
      description: `Raises a tier-${tier} weapon to tier ${Math.min(6, tier + 1)}.`,
    }));
    items.push(it({
      id: `it_up_armor_t${tier}`, name: `${TIER_PREFIX[tier - 1]} Lacquer`, category: 'upgrade', tier,
      rarity: tier >= 5 ? 'rare' : 'uncommon', price: 250 * tier * tier,
      upgradeFor: 'armor',
      description: `Raises tier-${tier} armour to tier ${Math.min(6, tier + 1)}.`,
    }));
  }

  /* ------------------------------------------------------ evolution stones */
  const stones: [string, string, string, number][] = [
    ['kindling', 'Kindling Stone', 'Stokes the ember inside a creature that holds one.', 1800],
    ['tide', 'Tide Stone', 'Calls a hidden tide in a creature\'s blood.', 1800],
    ['grove', 'Grove Stone', 'Reminds a creature of roots it never had.', 1800],
    ['gale', 'Gale Stone', 'Fills a creature with sky it has not yet tasted.', 1800],
    ['rime', 'Rime Stone', 'Freezes a moment so a creature can grow through it.', 2000],
    ['iron', 'Iron Stone', 'Hardens resolve the way ore hardens into steel.', 2000],
    ['prism', 'Prism Stone', 'Splits a creature\'s light into its next shape.', 2600],
    ['night', 'Night Stone', 'Lets a creature meet the self it hides from.', 2600],
  ];
  for (const [id, name, desc, price] of stones) {
    items.push(it({
      id: `it_stone_${id}`, name, category: 'consumable', tier: 4, rarity: 'rare',
      price, description: `${desc} Used on a compatible creature to evolve it.`,
    }));
  }

  /* ----------------------------------------------------------- quest items */
  const questItems: [string, string, string][] = [
    ['sealed_letter', 'Sealed Letter', 'A letter stamped with the Loomwardens\' knot.'],
    ['captains_badge', "Captain's Badge", 'Hadwin\'s badge — it opens the right doors.'],
    ['caravan_manifest', 'Caravan Manifest', 'A ledger of goods that never arrived.'],
    ['research_notes', 'Research Notes', 'Scribbled observations on fraying threads.'],
    ['frost_flask', 'Frost Flask', 'A sealed flask of impossible cold.'],
    ['moth_wing', 'Pale Moth Wing', 'A wing that will not crumble.'],
    ['bell_clapper', 'Bell Clapper', 'Heavy bronze, still salty.'],
    ['vault_key', 'Vault Key', 'Opens a cache buried by storms.'],
    ['expedition_journal', 'Expedition Journal', 'The last entries of a lost party.'],
    ['frayed_ribbon', 'Frayed Ribbon', 'Unravelling at both ends, somehow.'],
    ['loom_shard', 'Loom Shard', 'A fragment of the Loom\'s frame. Warm.'],
    ['seal_verdant', 'Seal of the Verdant Warden', 'One of three seals. Green light sleeps inside.'],
    ['seal_iron', 'Seal of the Iron Warden', 'One of three seals. It rings when held.'],
    ['seal_aether', 'Seal of the Aether Warden', 'One of three seals. It hums with numbers.'],
    ['frayhand_sigil', "Frayhand's Sigil", 'Proof you stood where the weave ends.'],
    ['keeper_thread', 'Keeper Thread', 'A single thread Ossian will not let go of.'],
    ['guild_medallion', 'Guild Medallion', 'Sandstriders issue these to trusted friends.'],
    ['tidechart', 'Old Tidechart', 'Shows a bay that no longer exists.'],
  ];
  for (const [id, name, desc] of questItems) {
    items.push(it({
      id: `it_quest_${id}`, name, category: 'quest', tier: 1, rarity: 'rare',
      price: 0, sellPrice: 0, description: desc, stackable: false,
    }));
  }

  return items;
}
