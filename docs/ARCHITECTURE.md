# Architecture — Whispering Vale

## Principles
1. **Deterministic world.** All content derives from one world seed via `src/core/rng.ts`.
   Same seed ⇒ same terrain, same props, same creature spawns. No `Math.random()` in world code.
2. **Data-driven creatures.** Species are tables, models are procedural. No creature is
   hard-coded into gameplay logic; capabilities (ride, smash, illuminate, …) are flags read
   by the traversal/interaction systems.
3. **Offline-first.** Zero runtime network calls. Everything is generated in-browser.
4. **Modular systems.** Each folder owns one concern; `Game` wires them together.

## Module map
```
src/
  core/       rng (seeded PRNG/hash), input (keyboard/mouse/pointer-lock), game (loop & wiring)
  world/      noise (value noise + fBm/ridged), terrain (height field, river, biomes),
              chunk (meshing + streaming), vegetation (instanced props)
  player/     controller (movement physics), cameraRig (orbit + collision),
              explorer (procedural player character)
  render/     sky (dome shader, sun, fog), water (animated surface)
  ui/         hud (DOM overlay)
tests/        unit tests (rng, noise, terrain) — pure logic, run headless via Vitest
```

## World generation pipeline
1. `Terrain.height(x, z)` = broad hills (fBm) + ridged mountains (north-biased mask)
   − river carve (deterministic centre line `riverCenterX(z)`) + detail noise.
2. `ChunkManager` streams chunks (32×32 cells × 3.2 u) around the player, builds at most
   2 meshes/frame, disposes distant ones. Vertex colours from a biome palette
   (sand/grass/forest/rock/snow/water) blended by height, slope and moisture.
3. Vegetation instances are placed by hashing chunk coordinates — revisiting regrows
   identical trees.

## Rendering notes
* three.js WebGL2, ACES tone mapping, PCF soft shadows in a small box around the player.
* Sky is a BackSide gradient-dome shader (no textures anywhere in the game).
* Fog colour matches the horizon band to hide the chunk edge seamlessly.

## Persistence (Phase 5)
Save files will be versioned JSON in `localStorage` (world seed, player state, party,
discovered species). The world itself is never stored — it is regenerated from the seed.

## Testing strategy
* **Headless (Vitest):** determinism of rng/noise/terrain, river carving, biome rules,
  spawn validity, chunk coordinate math, save serialization (later).
* **Human-in-the-loop (live preview):** rendering, controls, feel. The sandbox has no
  headless WebGL, so visual verification is done in the browser preview.
