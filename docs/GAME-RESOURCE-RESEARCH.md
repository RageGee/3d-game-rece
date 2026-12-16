# Game Resource Research

**Date:** 2026-12-16 · Research only unless explicitly stated. Licences verified where
the source exposes one.

## 1. Three.js (core engine — retained)

Version 0.187.x (npm). No reason to replace (mission rule 6 respected). Capabilities
already used: ShaderMaterial sky dome, DirectionalLight + shadow map, HemisphereLight,
FogExp2, InstancedMesh vegetation, procedural BufferGeometry terrain/water. Candidates
for later use: Points starfield, canvas-generated textures, layered fog, vertex-animated
water (already), post-processing (kept out for performance).

## 2. Sculta (github.com/wrong-nebula/sculta) — ADOPTED as build-time asset tool

- **What:** pure-Rust headless 3D polyhedral modeling engine for AI agents — CLI, WASM,
  MCP server. Declarative `Sculta-Pipe` language (`box | bevel | shell | cut`, semantic
  selectors, manifold CSG booleans, bevel, shell, subsurf, loft, sweep, text3d, patterns).
- **Exports:** glTF `.glb` (Y-up, PBR factors), `.obj`, `.stl`, `.3mf`, `.step`; PNG
  studio renders; SVG blueprints. Import: glb/obj/stl with decimation.
- **Licence: GPL-3.0** (verified via GitHub API on 2026-12-16; the iOS POC states the same).
- **Platform:** `npx -y sculta-3d` works in this sandbox (verified: `sculta 0.4.7`);
  native Rust build impossible here (no cargo).
- **Integration boundary (important):** the game (MIT) uses Sculta the way a compiler is
  used — as a **build-time generator of meshes we author**. Tool output is not a derived
  work of the tool; nothing GPL is linked, bundled, or shipped with the game. Provenance
  of any generated `.glb` is recorded in `docs/` (script + tool version). If this policy
  is ever questioned, drop the generated mesh and regenerate procedurally — the game
  does not depend on any generated asset to run.

## 3. Sculta iOS POC (github.com/Anything-That-Works/Sculta-iOS-POC) — reference only

SwiftUI app wrapping Sculta WASM in a WKWebView (research-value: proves Sculta WASM runs
embedded with a JS bridge; ~5–30 ms eval). Swift side never compiled even by its author.
Bundles GPL Sculta → warns about App Store incompatibility. **No code reuse.** Mobile
remains out of scope for Whispering Vale (not claimed).

## 4. Voidlight (github.com/kevintngo/voidlight) — zero reuse

GitHub license endpoint returns no license → **unlicensed**. Study topics only
(atmospheric lighting, shaders, particles). No code, no assets copied, ever.

## 5. PokeAPI (github.com/PokeAPI/pokeapi) — major creature-system reference

- **Licence:** BSD-3 (code). **Pokémon IP is NOT licensed for redistribution** — sprites,
  artwork, names, and franchise assets must never enter Whispering Vale. Used strictly as
  a data-structure and design-analysis reference.
- **Reachability:** pokeapi.co is blocked from this sandbox; the data lives in the repo at
  `data/v2/csv` (verified listing) and `data/v2/sprites`, `data/v2/cries`.
- **Data model (187 CSV tables, relational):** key tables for Whispering Vale design:

| PokeAPI table | Relationship | Application here |
|---|---|---|
| `pokemon_species` (+ `_names`, `_prose`, `_flavor_text`) | species root; genus, generation, capture rate, growth rate, evolution chain | species identity, discovery journal copy, rarity tuning |
| `pokemon` (1351 rows) | forms/instances → species, height/weight | size classes, mass-based movement profiles |
| `pokemon_shapes` (+ `_prose`) | **anatomy taxonomy** (e.g. "quadruped", "serpentine", "head/arms", "wings") | our anatomy-family framework (see CREATURE-DESIGN-FRAMEWORK.md) |
| `pokemon_habitats` (+ names) | habitat enum (cave, forest, grassland, mountain, rare, sea, urban, waters-edge, unknown) | habitat-based spawning tiers |
| `pokemon_colors` | one primary colour per species | colour-budget rule (2 hues + accent) |
| `pokemon_types` / `types` / `type_efficacy` | affinity matrix | future elemental/environmental interactions |
| `pokemon_abilities` (incl. `is_hidden`) | ability slots per instance | capability flags + hidden/potential abilities |
| `evolution_chains` (540) / `evolution_triggers` / `pokemon_evolution` | chain + trigger conditions (level, item, trade, happiness…) | optional growth/transformation paths |
| `encounters` / `encounter_slots` / `encounter_methods` / `encounter_conditions` | **location-based spawn rates, level ranges, rarity slots** | deterministic spawner weighting, rarity classes |
| `growth_rates` / `experience` / `natures` / `stats` | progression curves, personality modifiers | future creature progression |
| `pal_park` / `pal_park_areas` | habitat area encounter ratings | biome encounter-density tuning reference |
| `pokemon_forms` / `form_*` / gender differences (`pokemon.gender` ids) | form variations, regional/gender deltas | variant plan (small geometry deltas on shared rig) |
| `pokemon_items`, `locations`, `regions` | item/location relations | collectibles & landmark design reference |

- **Visual library study (sprites/artwork — research only):** analyzed a Gen-1 complete
  silhouette reference chart (fetched via image search for analysis; **not shipped**):
  1. Every species is identifiable in pure silhouette — identity lives in **mass
     distribution** (orbic / lithe / winged / serpentine / bulky-biped).
  2. **Signature-trait anchors** (Farfetch'd's leek, Cubone's skull, Magnemite's magnets,
     Charmander's tail flame) make silhouettes unique with tiny extra geometry.
  3. **Evolution stages grow mass/appendages while keeping the anchor** (Squirtle→Blastoise
     adds cannons; Pidgey→Pidgeot grows wingspan; identity hook preserved).
  4. **Neoteny:** small/cute = oversized head relative to body; large/powerful = smaller
     head ratio + thicker limbs.
  5. **Colour budget:** 1–2 dominant hues + 1 accent (Pikachu: yellow + red cheeks).
  6. **Gender/variant deltas** are small, readable geometry changes (horns, size, spikes).
  7. Species never rely on texture alone — geometry carries identity (perfect for our
     flat-shaded procedural style).

## 6. "Regame" — identity NOT established

Three unrelated candidates surfaced: `mcrowe/regame` (dormant 2D TypeScript engine,
2017–2020), the EU "RAGE" applied-gaming asset-repository project (2017 paper), and
`regame-mcp` (Android reverse-engineering tooling — out of scope and ethically fraught).
Per instructions, no further investigation and no adoption.

## 7. Audio production

No ffmpeg/whisper/demucs in the environment; TTS tools produce speech only. Decision:
**all game audio is synthesized in-browser with the WebAudio API** — wind (filtered
noise), bird chirps / crickets (oscillator patterns), interaction SFX (envelope bursts).
Original by construction, zero assets, zero licences needed.

## 8. Other tooling notes

- ImageMagick `convert` is available for texture baking if canvas textures are not enough.
- `generate_image` (Arena) can produce original concept art for design documents and UI
  mockups; generated output is original content and safe for docs (verified capability,
  used for the creature concept sheet).
