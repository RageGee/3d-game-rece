# Next-Phase Implementation Report

**Date:** 2026-12-16 · **Branch:** `arena/82629c8a-dtf-auto-prep` · Everything below was
implemented and verified in this phase. Research deliverables are separate
(NEXT-PHASE-CAPABILITY-AUDIT, GAME-RESOURCE-RESEARCH, CREATURE-DESIGN-FRAMEWORK,
NEXT-PHASE-IMPROVEMENT-ROADMAP).

## 1. What was implemented (5 milestones)

### M1 · Day/night cycle + atmosphere — `e0645a5`
- `src/render/sky.ts` rewritten as a time-aware atmosphere: 9-keyframe 24-hour palette
  (sky gradient, fog, background, sun colour/intensity, hemisphere fill, star
  visibility, day factor) driven by pure, tested functions `skyPalette()`/`sunDirection()`.
- One shadow-casting key light tracks the sun by day and the moon at night; 700-point
  deterministic starfield; moon disc. 8 real minutes per in-game day; time persists
  in the save (optional field, old saves default to morning).

### M3 · Discovery journal — `39393f9`
- `src/creatures/discovery.ts` (pure state: seen/befriended, completion, tolerant
  restore), `src/ui/journal.ts` (J-key panel with statuses, behaviour, habitats,
  ability tags, counters), first-sighting toasts, recruitment tracking.
- Persisted via optional `discovered`/`recruitedSpecies` save fields — pre-existing
  saves load unchanged.

### M4 · Capability-based obstacle framework — `39393f9`
- `src/creatures/abilities.ts`: `AbilityKind` registry (`smash`, `cut`, reserved
  `burn`/`illuminate`) with generic `canSolve`/`solveKind`. Obstacles declare kinds,
  never species.
- `cut` capability added (Mossling); `VineThicket` (`src/world/vinegate.ts`): second
  gate on the forest path solvable by **cut OR smash** — two creatures, one problem,
  two solutions. Game gates unified behind `gateList()`/`resolveGates()`: prompts name
  the actual verb ("Mossling cuts the vines"), F resolves with any capable member,
  both gates collide and persist (`vineCleared` optional save field).

### M5 · Procedural audio — `2466d14`
- `src/audio/synth.ts`: 100% WebAudio synthesis, zero audio files. Wind ambience
  (filtered noise + slow LFO), scheduled day birdsong / night crickets from
  deterministic pattern generators, and SFX: footsteps (distance-metered), jump,
  land, splash, befriend chime, discovery sting, smash boom, cut swipes, UI blip,
  flight takeoff/landing. M mutes; context unlocks on first user gesture; every call
  no-ops safely before unlock.

### M2 · Creature animation polish — `3ae9599`
- Deterministic `eyeBlink()` envelope (tested); eyes + glints blink together.
- Idle breathing on all four species, alert-reactive poses (Gustwing pitch-up,
  Stoneling head-lift, Brookskip perk) on top of the existing gait/hop/flap cycles.

## 2. Files created / modified

**Created:** `src/audio/synth.ts`, `src/creatures/abilities.ts`, `src/creatures/discovery.ts`,
`src/world/vinegate.ts`, `src/ui/journal.ts`, `tests/sky.test.ts`, `tests/discovery.test.ts`,
`tests/abilities.test.ts`, `tests/audio-patterns.test.ts`, `tests/models.test.ts`,
`docs/creature-concept.jpg` (original concept sheet via Arena image generation).
**Modified:** `src/render/sky.ts` (rewritten), `src/core/game.ts` (time, journal, gates,
audio, discovery), `src/creatures/species.ts` (`cut`, descriptions), `src/creatures/models.ts`
(blink/breathe/alert), `src/world/obstacle.ts` (`solvableBy`), `src/save/storage.ts`
(optional fields), plus docs.
**Removed:** none. **New dependencies:** none (package.json untouched).

## 3. Tests & build (exact results)

| Command | Result |
|---|---|
| `npx tsc --noEmit` | exit 0 |
| `npx vitest run` | **16 files, 112 tests, 112 passed** (was 84/11 at phase start) |
| `npm run build` | success — bundle ≈616 KB JS / **157.74 KB gzip** (was 151.93) |

28 new tests: sky palettes/arcs (8), discovery (7), abilities (6), audio patterns (4),
animation envelopes (3). Existing 84 all still green — zero regressions.

## 4. Browser / manual validation

- Dev server live preview (Vite, port 5173) serves the final build — the human
  validation channel for visuals, audio and feel (no headless WebGL exists here).
- Windows PowerShell verification (user-side, per division of labour):
  `npm.cmd ci && npx tsc --noEmit && npx vitest run && npm run build`.

## 5. Known limitations (honest)

- Sound and visuals are verified by ear/eye in the preview only — not machine-verifiable.
- `cut`/`burn`/`illuminate` kinds exist in data only where listed; burn/illuminate are
  reserved, unsolvable (tested).
- Day length (8 min) and palette keys are art-direction defaults, tunable constants.
- Bird/cricket scheduling uses `Math.random()` for variety (deliberately non-seeded);
  the pattern generators themselves are deterministic and tested.
- No mobile/touch support (not claimed). WebGPU not attempted (WebGL2 baseline fine).

## 6. Remaining work (next recommended tasks)

1. **Sculta build-time landmark props** — generate a stone arch/ruin GLB (provenance-
   documented) to give the world a first real landmark; the pipeline is verified
   (`npx sculta-3d` works) but asset authoring is the next step.
2. **Rarity-weighted spawn slots** (PokeAPI `encounter_slots` pattern) + day/night
   creature behaviour (sleeping at night).
3. **Journal completion reward + first light quest** ("the vine-bound grove").
4. **Creature progression** via the `growth` field (design framework §7).
5. Water depth/diving with `swim` creatures; more flying species (profiles only).

## 7. Mission success criteria — status

| Criterion | Status |
|---|---|
| Capabilities discovered & documented | ✅ NEXT-PHASE-CAPABILITY-AUDIT.md |
| Resources evaluated (Three.js/Sculta/Voidlight/PokeAPI/Regame) | ✅ GAME-RESOURCE-RESEARCH.md |
| PokeAPI beyond basic species data | ✅ 187-table model mapped (shapes/habitats/encounters/evolution) |
| Visual research → original design framework | ✅ CREATURE-DESIGN-FRAMEWORK.md + concept sheet |
| Repository audited first | ✅ baseline 84/11 recorded; no reruns wasted |
| ≥1 meaningful playable improvement | ✅ 5 milestones (day/night, journal, abilities, audio, animation) |
| Existing tests healthy | ✅ 84 → 112, zero regressions |
| Performance not degraded | ✅ +6 KB gzip for 4 systems; no new heavy draws |
| Accurate implementation report | ✅ this document |
| Verified changes on GitHub | ✅ pushed to `arena/82629c8a-dtf-auto-prep` |
