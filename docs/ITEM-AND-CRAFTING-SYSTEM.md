# ITEM & CRAFTING SYSTEM — MYTHWEAVE

Source of truth: `public/data/items.json` (359), `recipes.json` (208),
`loot.json` (54 tables), `shops.json` (55), `skills.json` (9).
Validation: `tools/generate/validate.ts` + `tests/content.test.ts`
(includes an **ingredient-sourcing** test: every recipe input must be a real
item id AND obtainable from loot tables, markets, gather nodes or events).

## 1. Item register

| Kind | Examples | Count | Sourcing |
| --- | --- | --- | --- |
| `heal` | threadleaf salve, honeyed broth | ~30 | market + loot |
| `healFrac` | woven poultice | ~8 | crafted |
| `capture` | mulberry capsule, brass braid capsule | 3–4 | market + rewards |
| `battleBuff` | ironbloom tea, gale feather charm | ~10 | crafted |
| `cure` | ember tea (scorch), frost balm | statuses | market |
| `restorePP` | silph thread, aether ink | ~6 | loot |
| `escape` | gale feather, smoke bell | ~6 | loot |
| `expBoost` | glimmer moss | 2 | gather |
| `revive` | loom lily, second-spindle root | 4 | crafted + rare loot |
| `material` | emberglass shard, moon-silver wire, mythic strand… | ~180 | **gather nodes** (34 kinds), loot, campfire |
| `equipment` | braid rings, charms (accessory) | ~20 | craft + market |
| `quest` | seals, letters, keys | plot-locked | story |

## 2. Ingredients — every source is real

- **Loot tables** (`loot.json`): wild wins, trainer wins, rifts, landmark /
  vault caches (`lt_landmark_*`, `lt_vault_*`).
- **Gather nodes**: overworld tiles per biome (`nodes` in biome data —
  emberglass shards, river stones, nightbloom…), 3-step harvest with a
  seeded timer.
- **Markets**: 55 shops with rotating stock and prices; sell price =
  `floor(buy × 0.5)`.
- **Events**: the run's daily event may gift materials or boost a source.
- **Campfire / stations**: cooking and alchemy convert base ingredients.

## 3. Recipes (208)

Fields: `id · station (field|campfire|kitchen|forge|alchemyTable|loom) ·
inputs[{item,qty}] · output · skillXp{skill,amount} · tier`.

- Station requirement is enforced in `menu.ts` `canCraft`: field recipes are
  always available; others need the matching **station glyph** in town
  (workbench / kitchen / forge / alchemy table / loom / campfire).
- Skill XP feeds the 9 skills (`skillLevel` = 1 + thresholds crossed, cap 10)
  shown in the menu.
- Craft flow: menu → station panel → craft (consumes, grants item, toasts,
  notifies `craft` quests, saves).

## 4. Economy

Currency = **motes (◈)**. Sources: quest rewards, sell loot, battle payouts.
Sinks: market items, station fees (future), fast-travel (free in slice).
Start: 1,500 motes; balancing is data-driven (`coins` in quests).

## 5. Equipment

`kind: 'equip'` with `statMods` and `slot` (accessory). Equip/unequip mutates
`game.equipped[slot]`; passive application to battle stats is a roadmap item
(`IMPLEMENTATION-ROADMAP.md` §2.4) — slots, UI and persistence already work.
