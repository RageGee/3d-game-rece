# Changelog

All notable changes to this project are documented here.
Format inspired by [Keep a Changelog](https://keepachangelog.com/).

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
