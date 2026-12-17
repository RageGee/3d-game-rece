/**
 * Shops per town — tiered stock, schema-conformant ShopDef
 * ({ id, name, kind, town, inventory, buyRate }).
 */
import type { ItemDef, ShopDef, ShopStock, TownDef } from '../../../src/content/schema.ts';
import { Gen, subSeed, MASTER_SEED } from '../lib/util.ts';

export function buildShops(seed: number = MASTER_SEED, towns: TownDef[], items: ItemDef[]): ShopDef[] {
  const shops: ShopDef[] = [];
  const g = new Gen(subSeed(seed, 'shops'));
  let n = 0;
  const nextId = (label: string): string => `sh_${String(++n).padStart(3, '0')}_${label}`;

  const byCategory = (cat: ItemDef['category']): ItemDef[] =>
    items.filter((it) => it.category === cat);

  const priceBand = (it: ItemDef, townTier: number): boolean =>
    it.tier <= Math.min(6, townTier + 1);

  for (const town of towns) {
    const tier = town.tier;
    const add = (
      idSuffix: string, label: string, kind: ShopDef['kind'],
      stock: ItemDef[],
    ): void => {
      const inventory: ShopStock[] = stock
        .filter((it) => priceBand(it, tier) && it.category !== 'quest')
        .map((it) => ({ item: it.id, price: it.price }));
      if (inventory.length === 0) return;
      shops.push({
        id: nextId(idSuffix),
        name: `${label} of ${town.name}`,
        kind,
        town: town.id,
        inventory,
        buyRate: 0.5,
      });
    };

    const consumables = byCategory('consumable').filter((it) => it.tier <= tier + 1);
    const sigils = byCategory('sigil').filter((it) => it.tier <= tier + 1);
    const weapons = byCategory('weapon').filter((it) => priceBand(it, tier));
    const armor = byCategory('armor').filter((it) => priceBand(it, tier));
    const accessories = byCategory('accessory').filter((it) => priceBand(it, tier));
    const tools = byCategory('tool').filter((it) => it.tier <= tier + 1);
    const foods = byCategory('food').filter((it) => it.tier <= tier + 1);
    const upgrades = byCategory('upgrade').filter((it) => it.tier <= tier + 1);
    const stones = items.filter((it) => it.id.startsWith('it_stone_') && tier >= 2);

    // every town: general provisions + grocer
    add('general', 'General Store', 'general',
      [...consumables.filter((c) => ['it_pot_mending_tonic', 'it_cure_salve', 'it_cure_antitoxin', 'it_pot_smoke', 'it_pot_bait', 'it_cure_dream_dust'].includes(c.id)),
       ...tools, ...upgrades, ...stones]);
    add('grocer', 'Grocer', 'grocer',
      [...foods, ...items.filter((it) => ['it_ore_copper', 'it_ore_iron', 'it_wood_pine', 'it_wood_oak', 'it_herb_dewleaf', 'it_herb_sunblossom', 'it_fungus_cap', 'it_fish_river', 'it_fish_silverfin', 'it_misc_sweetberry', 'it_misc_sunroot', 'it_misc_salt'].includes(it.id))]);

    if (weapons.length > 0) add('weapon', 'Weaponsmith', 'weapon', [...weapons, ...upgrades.filter((u) => u.id.startsWith('it_up_weapon'))]);
    if (armor.length > 0) add('armor', 'Armourer', 'armor', [...armor, ...upgrades.filter((u) => u.id.startsWith('it_up_armor'))]);

    if (tier >= 2) {
      add('apothecary', 'Apothecary', 'apothecary',
        consumables.filter((c) => c.tier >= 2 || c.id.includes('cure')));
      add('sigil', 'Sigil Broker', 'sigil', sigils);
    }
    if (tier >= 3) {
      add('oddities', 'Oddities Curio', 'oddities', [...accessories, ...sigils.slice(0, 4)]);
    }
    if (tier >= 4) {
      add('master', 'Master Weaver Outfitter', 'general',
        items.filter((it) => it.tier >= 4 && ['consumable', 'sigil', 'accessory'].includes(it.category)));
    }
    void g;
  }

  return shops;
}
