# Phase 5 Verification & Stabilization Report

**Date:** 2026-12-16 · **Branch:** `arena/82629c8a-dtf-auto-prep` · **Pre-Gate-1 commit:** `0652606`

## 1. Exact tool results (post-stabilization)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0, no diagnostics |
| `npx vitest run` | **10 files, 62 tests, 62 passed, 0 failed** (2.14 s) |
| `npm run build` | success — `dist/index.html` 0.94 kB, `index-*.js` 590.13 kB (**150.17 kB gzip**) |
| `npm run dev` | Vite 8.4.4 on port 5173, all modules serve HTTP 200 (live preview) |

Pre-stabilization baseline was 40 tests passing (7 files). 22 tests were added in Gate 1.

## 2. Verified features (code audit + automated tests)

| Feature | Evidence |
|---|---|
| Deterministic world generation (same seed ⇒ same world) | `rng/noise/terrain` determinism tests; spawner determinism test (identical species+positions for identical seed) |
| Chunk streaming & unload | `ChunkManager` audit (build queue cap 2/frame, dispose on exit, geometry disposal confirmed) |
| Terrain, river carving, biome classification | 12 terrain tests (river below sea level, banks higher, biome gates, normals, moisture gradient) |
| Water, sky, fog (render systems) | Code audit + dev-server module checks; **visual check is manual (no headless WebGL here)** |
| Player movement, gravity, jumping, slope sliding, water buoyancy | Code audit; physics covered indirectly by creature-ride tests (same terrain-snap pattern) |
| Creature spawning / determinism / despawn / population cap | 5 new spawner tests |
| Creature AI: flee (shy), approach (curious), wander (neutral), follow (recruited), idle-hold (mounted) | 7 new creature AI tests |
| Befriending + party capacity (max 4) | Party tests (cap, full flag, recruited flag) |
| Active creature selection (1–4) | Party `select`/`active` tests; game wiring audited (now edge-triggered) |
| Ground riding + steep-slope slowdown + dismount | 3 new ride tests (direction, hold-position, slope slowdown) + wiring audit |
| Boulder gate collision, smash, persistent open state, announce-once | 5 obstacle tests |
| Save/load round-trip, corrupt/wrong-version rejection, fresh world | 3 save tests + `main.ts`/`storage.ts` audit (`?fresh=1`, N-key reset, same-world-only restore) |
| Resource disposal (chunk/vegetation/creature/party/boulder) | Code audit; `Creature.dispose` test (scene removal) |

## 3. Bugs discovered and fixed (Gate 1)

1. **Party-full toast spam** — holding E with a full party re-fired the "Party is full" toast every 1.1 s. Fixed: static prompt replaces the hold-progress flow when full.
2. **Digit-key HUD rebuild every frame** — holding 1–4 rebuilt the party panel DOM each frame. Fixed: edge-triggered selection (`consumePress`).
3. **Bogus autosave from title screen** — `beforeunload`/45 s autosave wrote a save even if the player never left the title screen, causing a false "Welcome back — progress restored" on the next visit. Fixed: saves are gated on `titleVisible`.
4. **Gameplay actions fired under the title screen** — R/F/K/E were processed while the title overlay was up. Fixed: interaction/actions/selection run only after the title is dismissed.
5. **Leaked event listeners** — the `KeyH` keydown and canvas click handlers were anonymous and never removed in `dispose()`. Fixed: named handlers, removed in `dispose()`.
6. **Recruited creature with no follow target ran wild AI** — if `update()` was ever called with `followTarget = null`, a recruited creature fell through to wild behaviour. Fixed: recruited + no target now holds position (idle).
7. **Dead export removed** — `CreatureSave` interface was superseded by `SaveData`/`PartySaveEntry` and never used.

Test-design defects found and fixed while writing verification tests (not product bugs): flee-assertion window exceeded the flee radius; steep-slope scan band missed the mountain zone; traversal-comparison flakiness replaced with a single-step forced-heading check of the exact code path.

## 4. Unverified / partially verified

* **In-browser rendering, camera feel, animation visuals** — no headless WebGL in this environment; verified manually via the live preview (browser validation).
* **Frame-rate under load** — chunk/vegetation/creature counts audited for bounds (≤ ~31 active creatures, 121 chunks, 2 builds/frame) but not profiled in a real browser.
* **Mobile/touch** — not implemented, not claimed.
* **Long-session memory growth** — disposal paths audited (shared geometry guarded, per-chunk `InstancedMesh.dispose()`); no soak test performed.

## 5. Remaining technical debt

* `Water.update` recomputes vertex normals every frame (73×73 grid) — cheap now, candidate for a shader-based wave later.
* `Party.list()` copies the member array on each call (multiple calls/frame) — minor GC churn.
* `beforeunload` autosave can't run reliably in all browsers (best-effort; 45 s autosave + K key are the guarantees).
* Terrain normals use fixed central-difference epsilon — fine for current scale.
* No discovery journal / progression yet (roadmap Phase 5 polish).
* Version numbers in the changelog (0.x) vs phase numbers (Phase 1–6) use different scales — clarified in CHANGELOG header going forward.

## 6. Documentation reconciliation

* `README.md`: corrected "27 passing" → current count; test list updated to all 10 suites.
* `docs/PHASE0_AUDIT.md`: historical "24/24" annotated with the current count.
* `docs/ARCHITECTURE.md`: module map extended (creatures/, save/, obstacle, player/flight), test strategy updated.
* `docs/ROADMAP.md`: Phase 5 marked verified; this report linked.
* `CHANGELOG.md`: 0.5.0 entry documents the verification pass and fixes.

## 7. Milestone status after Gate 1

**Phase 5 (Persistence & game loop): VERIFIED (core).** The complete Part 8.1 minimum playable checklist passes code-level verification, with rendering validated manually in the live preview. No serious defects remain — proceeding to Gate 2 (Phase 6: creature-powered flight).

*Postscript: Gate 2 added the creature-powered flight system afterwards (22 flight
tests; 84 tests / 11 suites total as of 2026-12-16). The numbers above record the
Gate 1 snapshot.*
