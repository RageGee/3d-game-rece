# Roadmap — Infinite Procedural 3D Creature Adventure

First playable region: **Whispering Vale**. Status markers: ✅ done · 🔨 in progress · ⬜ planned.

## Phase 0 — Discovery & resource audit ✅
- Repository confirmed, capabilities audited, PokeAPI & Voidlight researched (see `docs/PHASE0_AUDIT.md`).
- Stack chosen: TypeScript + Vite + three.js (all permissive licenses, zero runtime network calls).

## Phase 1 — Foundation & game prototype ✅
- [x] Vite + TypeScript project scaffold, dev server, production build, Vitest suite
- [x] Seeded deterministic terrain (analytic height field, river, mountain range, biome colours)
- [x] Chunk streaming with unload (infinite in every direction)
- [x] Third-person player controller (run/sprint/jump, slope sliding, water floating)
- [x] Orbit camera with terrain collision + zoom
- [x] Stylized sky dome, sun shadows, fog, animated water
- [x] Explorer character (procedural model, walk animation)
- [x] HUD (title screen, controls, live stats)
- **Success condition met:** player can open the browser game and move around a real 3D world.

## Phase 2 — Living landscape 🔨
- [x] Instanced trees, rocks, grass tufts placed deterministically per chunk
- [ ] Day/night cycle (sun arc, colour grading)
- [ ] Ambient particles (pollen, mist), birdsong/atmosphere audio hooks

## Phase 3 — Living creatures ⬜
- [ ] Original procedural creature models (distinct silhouettes, 3 archetypes minimum)
- [ ] Data-driven species table (id, size, stats, habitat, behaviour, capabilities)
- [ ] Spawn system tied to biome + chunk determinism
- [ ] AI states: wander, rest, flee, curious approach (distance-tiered simulation)
- [ ] Interaction (approach prompt), capture/recruitment, party panel

## Phase 4 — Creature-powered exploration ⬜
- [ ] Ground riding (faster travel with ridden creature)
- [ ] One additional traversal mode (e.g. glide/flight or swimming)
- [ ] Environmental obstacle solvable by a creature ability (blocked pass)
- [ ] Discovery reward when a creature ability opens new ground

## Phase 5 — Persistence & game loop ⬜
- [ ] Save/load via localStorage (party, position, world seed, discoveries)
- [ ] Discovery journal, light progression
- [ ] Polish pass (feel, feedback, performance)

## Phase 6 — World expansion ⬜ (future)
- More biomes (desert, snowfields, caves), more creatures and abilities, weather,
  destructible terrain, construction, optional combat, mobile/touch controls.

## Definition of success (tracked honestly)
The project succeeds when the game launches, the player moves, procedural terrain exists,
creatures appear and behave, interaction + capture work, at least one creature ability and
one environmental interaction work, and progress saves locally. Each item is reported as
verified or unverified in the changelog as it lands.
