# TESTING & VERIFICATION — MYTHWEAVE

Command: `npm test` (Vitest 5, jsdom where DOM is needed) · `npm run verify`
= generate + test + build.

## 1. Current gate (this branch)

| Gate | Result |
| --- | --- |
| `tsc --noEmit` | **0 errors** (src, tests, tools, vite config) |
| Content generator | **0 errors · 97 files · deterministic** (regenerate → byte-identical) |
| Test suites | **21 passed** |
| Test cases | **153 passed** |
| Production build | Vite → `docs/` green |

## 2. Suite map

| Suite | What it pins |
| --- | --- |
| `content.test.ts` | 1,710 species ≥ target, uniqueness, shard wiring, moves/abilities counts, type-chart sanity, quest field schema (`lines`, `qty`), **every recipe ingredient has a real source**, dialogue graph edges resolve, shop stock valid |
| `loader-contract.test.ts` | `serializeBundle` order = manifest `files[]` (incl. `items.json`), loader accepts every bundle, BASE_URL-relative root |
| `battle.test.ts` | damage formula (STAB, crit, weather), status end-of-turn, AI selection respects accuracy/power, capture probability bounds & monotonicity, exp/level curve, evolution gates, rewards only on foe faint, **persistent-HP sync** (takeTurn writes back) |
| `creature-art.test.ts` | determinism, symmetry, palette rules, eye/sclera shading, silhouette non-empty, distinct hashes across species |
| `character-art.test.ts` | 32×48/48×48 sizes, determinism, portrait ≠ overworld hash, palette bounds |
| `smoke.test.ts` | **end-to-end in jsdom**: boots `src/main.ts` with filesystem-backed fetch + canvas stub → title → New Game → starter dialogue binds a creature → overworld+HUD → menu (party card, 1,710-cell dex grid) → full **wild battle to a result** → back to world → save round-trip through localStorage |
| 16 prototype suites | rng/noise/input/storage/audio/models (regression net for reused systems) |

## 3. Determinism checks (run manually & in generator tests)

1. `node tools/generate/main.ts` twice → `git diff --stat public/data` empty.
2. Same seed → same `newGame()` event, same dialogue graphs (seeded RNG).
3. Battle replay: same seed + same action sequence → same logs (engine is
   pure; `tests/battle.test.ts` replays seeds).

## 4. Manual playtest script (for humans)

1. `npm run dev` → New Game → pick a starter → walk to gathering node → harvest.
2. Enter thicket → wild battle → weaken → capture → check dex & party.
3. Talk to every NPC type in Lumenhollow: keeper, rival, shop, trainer.
4. Accept a side quest from the board → gather 2 → auto-complete → reward.
5. Station craft (campfire) → heal at hearth → travel by threadway.
6. Save & reload → identical state; watch auto-save after a battle.

## 5. Known gaps (honest)

- No browser-matrix CI (works: Chromium-class engines; WebAudio/fonts untested
  in Safari — roadmap).
- Battle balance is formula-validated, not play-matrixed.
- The smoke test drives UI through DOM events; it does not assert pixel
  output of the world renderer (covered indirectly by unit sprite tests).
