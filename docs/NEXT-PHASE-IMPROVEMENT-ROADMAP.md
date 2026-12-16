# Next-Phase Improvement Roadmap

**Date:** 2026-12-16 · Ranked by actual gameplay impact after the repository audit
(84 tests / 11 suites green, clean tree at `e4d45e0`). Each milestone: problem →
proposal → tools → verification. No rewrite; focused changes with tests.

## Priority 1 — Core experience

### M1 · Day/night cycle + atmosphere upgrade  ✅ IMPLEMENTED (this phase)
- **Problem:** static sky and constant lighting make the world feel inert.
- **Proposal:** full day/night cycle (sun/moon arcs, sky-palette keyframes, stars,
  fog/background tinting, light intensity ramps), time in the HUD + save.
- **Tools:** three.js (Sky shader + Points starfield), pure palette math.
- **Verification:** `tests/sky.test.ts` palette/arc maths (continuity, bounds, wrap),
  manual preview for looks.

### M2 · Creature animation + model polish (continuing)
- **Problem:** creatures are readable but stiff; walk cycles don't move legs.
- **Proposal:** procedural walk/run leg cycles, idle breathing, alert pose, eye glints.
- **Verification:** visual (preview), determinism unaffected (existing creature tests).

## Priority 2 — Creature gameplay

### M3 · Discovery journal + species discovery  ✅ IMPLEMENTED
- **Problem:** no reason to seek creatures; discoveries vanish.
- **Proposal:** J-key journal panel (seen/befriended per species), discovery toasts,
  completion counter, persisted in save (backward-compatible optional fields).
- **Verification:** `tests/discovery.test.ts`, save round-trip incl. old-format saves.

### M4 · Capability-based obstacle framework  ✅ IMPLEMENTED
- **Problem:** boulder smash is a one-off; mission requires generic ability solving.
- **Proposal:** `AbilityKind` registry + `canSolve(caps, kind)`; second obstacle
  (vine thicket) solvable by `cut` **or** `smash` — two creatures, one problem,
  two solutions. Mossling gains `cut`. Obstacles declare `solvableBy`, never species.
- **Verification:** `tests/abilities.test.ts` + VineGate tests; persistence tests.

## Priority 3 — Exploration
- Flight exists (Phase 6, verified). Next candidates: water-depth diving with
  `swim` creatures, climbable cliff shortcuts (requires new rig), landmark structures
  (Sculta-generated stone arch/ruin as a first build-time asset).

## Priority 4 — Progression
- Journal completion rewards (title card), light quests ("rescue the vine-bound
  grove"), creature progression via `growth` field (see design framework §7).

## Priority 5 — Production polish

### M5 · Procedural audio  ✅ IMPLEMENTED
- **Problem:** silent world; no audio assets or licences available (no ffmpeg etc.).
- **Proposal:** WebAudio synthesis — wind ambience, day birds, night crickets,
  footsteps, jump/land, befriend chime, smash boom, discovery sting; M mutes.
- **Verification:** `tests/audio-patterns.test.ts` for deterministic pattern maths;
  sound itself verified by ear in the live preview (honest: not machine-verifiable).

## Risks & constraints (tracked)
- **No headless WebGL** → all visual claims stay "manual preview" level. Never claimed
  as machine-verified.
- **GPL boundary** (Sculta): build-time generation only; provenance documented.
- **Save compatibility:** every new field is optional with defaults; `version: 1`
  schema retained; old saves load unchanged (tested).
- **Performance:** day/night adds per-frame uniform updates only; starfield is one
  Points draw; audio adds no render cost. Chunk/vegetation budgets untouched.
- **Windows verification:** user runs `npm.cmd ci && npx tsc --noEmit && npx vitest run
  && npm run build` independently; keep package.json dependency-free.

## Milestone order executed this phase
1. Docs (this roadmap + capability audit + resource research + design framework)
2. M1 day/night + atmosphere (tests) → commit
3. M3 discovery journal (tests) → commit
4. M4 ability framework + vine thicket (tests) → commit
5. M5 procedural audio (pattern tests) → commit
6. M2 creature animation polish (visual) → commit
7. Implementation report + doc sync → final commit & push

## Verification criteria (mission success)
- ≥1 meaningful playable improvement → **M1/M3/M4/M5 all land**.
- Existing tests stay green → full suite run after each milestone.
- Performance not degraded → no new draw-call-heavy systems; bundle size monitored.
- Docs accurate → implementation report records exactly what shipped.
