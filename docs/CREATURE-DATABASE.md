# CREATURE DATABASE — MYTHWEAVE

Generated register. Source of truth: `public/data/species/shard-NN.json`
(18 shards), plus `moves.json`, `abilities.json`, `evolutions.json`,
`types.json` — produced by `tools/generate/gen/*` and validated by
`tools/generate/validate.ts` + `tests/content.test.ts`.

## 1. Scale (implemented, not planned)

| Asset | Count | Target | Status |
| --- | --- | --- | --- |
| Species | **1,710** | ≥ 1,700 | generated & validated |
| Base-stat lines | 1,710 | 1:1 | generated (hp/atk/def/spa/spd/spe from archetype spread + tier) |
| Species forms (shiny / crest / elder) | 26 | — | generated |
| Evolution stages | **1,014** | — | chains: one → two → three, plus branching |
| Moves | **312** | ≥ 250 | generated with power/acc/pp/cost/effect |
| Abilities | **120** | ≥ 100 | generated |
| Types | 18 | ≥ 18 | complete + full chart |

## 2. Type system (18)

`ember · tidal · verdant · stone · gale · frost · volt · umbral · lumen ·
toxin · alloy · wisp · psyche · brawl · drake · beast · chitin · mystic`

The chart is a generated full asymmetric matrix consumed by the engine as
`typeMultiplier(chart, defTypes, atkType)` with 2× / 0.5× / 0× entries.
Tests pin matrix invariants (dual-type pair composition, at least one
immunity per type, no self-boost loop).

## 3. Stat model

Archetype spreads (bruiser, glass, wall, sweeper, caster, support, mixed)
× tier (base, elite, apex) → per-stat base values; final stats at level L:

```
hp   = floor(2·b·L / 100) + L + 10
other = floor(2·b·L / 100) + 5
expToNext(L) = L³
```

Every species gets a `baseTier` (1–5), `habitat` hints for encounter bias, and
a `catchRate` feeding the capture formula:

```
p = clamp((0.18 + 0.5·(1 − hp/max)) · sqrt(max(1,catchRate)/255)
          · ballBonus · statusBonus, 0.02, 0.90)
```

## 4. Design grammar (why they don't look like clones)

`src/art/creatureArt.ts` builds each silhouette from **body archetype
(round/serpent/winged/quad/biped/leviathan)**, **appendage archetype**, and
**habitat color ramp**, with mandatory symmetry, 3-shade depth, one accent
hue, and eye/sclera rules (front sclera is a shaded tint of the eye colour —
pinned by `tests/creature-art.test.ts`). Names come from a syllable grammar
with collision rejection (`tools/generate/lib/creatureNames.ts`).

## 5. Encounters & captures

- `encounters.json` — 10 biome tables (weights by tier/time), plus rift
  tables keyed to `rift_t*` flags.
- Wild picks in-game: biome table → weighted species → level roll; the run's
  **event of the day** can boost table rarity tiers.
- Caught species are recorded in `state.dex` (`seen/caught/count`), appended
  to party or storage, and can learn moves on level-up (PP tracked per
  `KnownMove`, max from `movesById`).

## 6. Evolution

`evolutions.json`: `speciesId → { to, level | flag | bond, moves? }`.
`checkEvolution` runs after exp grants; `applyEvolution` swaps the species in
place (keeping HP/exp/moves, updating dex), and the battle engine can show a
capture-time evolution (level gate satisfied).
