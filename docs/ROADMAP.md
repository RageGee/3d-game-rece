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

## Phase 2 — Living landscape ✅ (core) / 🔨 (polish)
- [x] Instanced trees, rocks, grass tufts placed deterministically per chunk
- [ ] Day/night cycle (sun arc, colour grading)
- [ ] Ambient particles (pollen, mist), birdsong/atmosphere audio hooks

## Phase 3 — Living creatures ✅
- [x] Original procedural creature models (4 species, 4 distinct archetypes)
- [x] Data-driven species table (id, size, habitat, behaviour, capabilities)
- [x] Spawn system tied to biome + chunk determinism
- [x] AI states: wander, flee, curious approach (behaviour-driven)
- [x] Interaction (hold-E prompt), recruitment, party panel, active selection

## Phase 4 — Creature-powered exploration ✅ (core)
- [x] Ground riding (mount/dismount, faster travel, sprint gallop)
- [x] Environmental obstacle solvable by a creature ability (boulder gate: F)
- [x] One additional traversal mode — **creature-powered flight** (Aerial
      traversal): reusable `FlightController` + per-species `FlightProfile`
      (capability-gated), grounded → takeoff → ascending → cruising →
      descending → landing, terrain clearance, ceiling, stall limitation,
      safe landing. Gustwing is the first flying mount. 22 flight tests.
- [ ] Discovery reward when a creature ability opens new ground

## Phase 5 — Persistence & game loop ✅ VERIFIED (core) / 🔨 (polish)
- [x] Save/load via localStorage (party, position, seed, smashed state)
- [x] Autosave + manual save (K) + fresh-world reset (N)
- [x] **Phase 5 verification pass complete** — 62 tests across 10 suites; see
      `docs/PHASE5_VERIFICATION.md` for the verified/unverified breakdown
- [x] **Discovery journal** (J) + first-sighting/recruitment tracking, persisted
- [x] **Day/night cycle** (sun/moon, stars, sky palettes, in-game clock)
- [x] **Capability-based obstacle framework** (smash/cut; vine thicket + boulder
      gate — one problem, multiple creature solutions)
- [x] **Procedural audio** (WebAudio synthesis: ambience + interaction SFX, M mutes)
- [ ] Light progression (journal completion reward, first quest)

## Phase 6 — World expansion ⬜ (future)
- More biomes (desert, snowfields, caves), more creatures and abilities, weather,
  destructible terrain, construction, optional combat, mobile/touch controls.
- More flying species (the shared FlightController just needs a new
  `FlightProfile` per species — see src/player/flight.ts).

## Definition of success (tracked honestly)
The project succeeds when the game launches, the player moves, procedural terrain exists,
creatures appear and behave, interaction + capture work, at least one creature ability and
one environmental interaction work, and progress saves locally.

Status of the Part 8.1 minimum playable checklist (updated 2026-12-16):
1. Open in browser ✅ (dev server / live preview)
2. Third-person character ✅
3. Explore a real 3D environment ✅
4. Walk procedural terrain ✅
5. Encounter creatures ✅
6. Creatures behaving naturally ✅ (wander/flee/approach AI)
7. Interact with creatures ✅ (approach + hold-E prompt)
8. Capture/recruit a creature ✅
9. View a creature party ✅
10. Creature-powered traversal ✅ (ground riding)
11. Creature-powered environmental interaction ✅ (smash the boulder gate)
12. Save/reload meaningful progress ✅ (localStorage)
Rendering is verified by a human in the live preview; logic items are covered
by the automated test suite (84 tests across 11 suites).
