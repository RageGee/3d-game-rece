# Changelog

All notable changes to this project are documented here.
Format inspired by [Keep a Changelog](https://keepachangelog.com/).
Note: the 0.x version numbers track releases; "Phase" numbers track the
roadmap in `docs/ROADMAP.md` — they are different scales.

## [0.7.0] — 2026-12-16 — Next phase: atmosphere, discovery, abilities, audio
### Added
- **Day/night cycle**: sun/moon arcs, 9-keyframe sky palettes (dawn/dusk/night),
  starfield, moonlit darkness, in-game clock (8 real minutes per day), time
  persisted in saves (old saves default to morning).
- **Discovery journal** (**J**): sightings and recruitments logged per species
  with behaviour/habitat/ability tags; discovery toasts; completion counter;
  persisted in saves (optional fields — old saves load unchanged).
- **Capability-based obstacle framework**: generic `AbilityKind` resolution
  (smash/cut, with burn/illuminate reserved); new **vine thicket** obstacle
  solvable by Mossling's `cut` **or** Stoneling's `smash` — obstacles declare
  ability kinds, never species; both gates collide and persist.
- **Procedural audio** (**M** mutes): synthesized wind ambience, day birdsong,
  night crickets, footsteps, jump/land, befriend chime, discovery sting,
  smash/cut, flight sounds — zero audio files, zero licences needed.
- **Creature animation polish**: idle breathing, deterministic eye blinks,
  alert-reactive poses on all four species.
- Research deliverables: capability audit, game-resource research (Sculta GPL
  tool-boundary adoption, PokeAPI 187-table study), creature-design framework
  with original concept sheet, improvement roadmap, this phase's implementation
  report (see docs/NEXT-PHASE-*).
### Changed
- Mossling description: razor leaf-blades (its `cut` role).
- 112 tests across 16 suites (28 new), zero regressions.

## [0.6.0] — 2026-12-16 — Creature-powered flight (Phase 6)
### Added
- **Aerial traversal**: recruit a Gustwing, mount with R, take off with Space.
  Full 3D flight with camera-relative steering, momentum, climb/dive
  (Space/Shift), terrain clearance, absolute ceiling, and a stall-based
  flight limitation (no stamina system — physics limits instead).
- Reusable `FlightController` (`src/player/flight.ts`): species-agnostic state
  machine (grounded → takeoff → ascending → cruising → descending → landing)
  driven by per-species `FlightProfile`s; future flying creatures only need a
  profile + the `flight` capability flag. Non-flyers cannot fly.
- Flight HUD status (state + metres above ground), takeoff/landing toasts,
  land-before-dismount rule, altitude-gated interaction prompts.
- 22 flight tests (state transitions, movement constraints, landing safety,
  species capability gating) — 84 total across 11 suites.

## [0.5.0] — 2026-12-16 — Phase 5 verification & stabilization
### Fixed
- Party-full "hold E" flow re-toasted every 1.1 s — now a static prompt.
- Holding 1–4 rebuilt the party HUD every frame — selection is edge-triggered.
- Title screen could write bogus saves (beforeunload / 45 s autosave) causing a
  false "Welcome back" on the next visit — saves now require leaving the title.
- R/F/K/E actions fired while the title overlay was up — gameplay input is
  gated until the title is dismissed.
- `Game.dispose()` leaked its `KeyH` keydown and canvas-click listeners.
- Recruited creatures with no follow target fell through to wild AI — they now
  hold position (mounted case).
### Removed
- Dead `CreatureSave` export (superseded by `SaveData`).
### Added
- 22 automated tests (62 total, 10 suites): creature AI transitions,
  ground-riding physics (incl. steep-slope slowdown), party rules,
  spawner determinism/despawn/cap, model disposal.
- `docs/PHASE5_VERIFICATION.md` — full verification report (verified features,
  exact tool results, defects, tech debt, milestone status).

## [0.4.0] — 2026-12-16 — Persistence & game loop
### Added
- Local save/load (localStorage, versioned payload): player position, party,
  smashed-obstacle state, play time. Autosave every 45 s and on page unload;
  manual save with **K**. Saved progress restores automatically on load;
  **N** on the title screen (or `?fresh=1`) starts a fresh world.

## [0.3.0] — 2026-12-16 — Creature-powered exploration
### Added
- Ground riding: mount/dismount (**R**) any rideable party member (Stoneling);
  camera-relative steering, sprint gallop, steep-slope slowdown.
- Blocked shortcut: a boulder gate on the northern path with circle collision.
  A smash-capable creature (**F**) clears it — the game's first
  creature-powered environmental interaction, with a smash animation and
  persistent "shortcut open" state.

## [0.2.5] — 2026-12-16 — Living creatures
### Added
- 4 original species (Mossling, Gustwing, Stoneling, Brookskip): data-driven
  table with habitats, behaviour profiles and capability flags.
- Procedural creature models per archetype with distinct silhouettes and
  procedural animation (walk gaits, wing flap, hop squash-stretch).
- AI: idle/wander/flee/approach with behaviour-driven reactions; deterministic
  biome-based spawning; distance despawn.
- Party system: hold-**E** befriending with progress bar, follower trail,
  selection with **1-4**, capability tags in the party panel.

## [0.2.0] — 2026-12-16 — Living landscape
### Added
- Deterministic instanced vegetation per chunk: trees (trunk + canopy), rocks, grass tufts.
- Biome-aware placement (forest/grass density, no props in water/rock/snow).

## [0.1.0] — 2026-12-16 — Foundation & first playable prototype
### Added
- Phase 0 audit report (`docs/PHASE0_AUDIT.md`): capability matrix, licensing review
  (PokeAPI: BSD-3 + IP caveat; Voidlight: no license, reference-only), feasibility plan.
- Vite + TypeScript + three.js scaffold; dev server with live preview; production build.
- Seeded procedural terrain: analytic height field, meandering river, north-biased mountain
  range, moisture field, biome colour palette (sand/grass/forest/rock/snow/water).
- Chunk streaming with distance unload — the world is infinite in every direction.
- Third-person player: run/sprint/jump, slope sliding, buoyancy in water, camera-relative
  movement with smoothed facing.
- Orbit camera with terrain collision, mouse look (pointer lock), wheel zoom.
- Atmosphere: gradient sky dome shader, sun with soft shadows, exponential fog, animated
  stylized water.
- Procedural explorer character with walk/idle animation.
- HUD: title screen, controls help (H), FPS/position/biome readout.
- Test suite (Vitest): 24 tests covering rng/noise/terrain determinism and rules.
- Docs: README, ROADMAP, ARCHITECTURE, this changelog.
### Fixed
- `hash1d` integer-mixing bug (float coercion collapsed all outputs to 0).
- Spawn point now performs a deterministic land search instead of a fixed offset that
  could land in the river valley.

## [0.0.0] — pre-project
- Repository initialized with stub readmes (replaced by this project).
