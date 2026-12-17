# Engine & Technology Evaluation — MYTHWEAVE

**Date:** 2026-12-16 · **Evaluator:** build agent · **Outcome:** stay on
**TypeScript + Vite + three.js** (already in this repo) with a purpose-built 2.5D
pixel-HD renderer. Godot was the leading external candidate and was investigated
seriously; migration was rejected for *this* environment and project, with reasons
below. This document records the actual investigation, not a post-hoc rationalisation.

## 1. Evaluation criteria (from the mission)

2.5D rendering & camera · pixel-art / low-res rendering · 3D models & animation ·
creature animation · large content databases · world & biome construction ·
combat & RPG systems · desktop & browser export · performance/memory · editor &
developer workflow · asset pipeline · documentation & community · license.

## 2. Environment facts that constrain the choice

Verified in this sandbox on 2026-12-16:

| Fact | Detail |
|---|---|
| Runtime | Node v22.22.3 (runs TypeScript directly via type stripping), npm 10.9.8, Python 3.11.2 |
| Network allow-list | `github.com`, `codeload.github.com`, `api.github.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org` only |
| No GUI | No display server, no Blender, no Godot editor, no Unity, no ffmpeg |
| Hardware | 2 cores, 3.8 GB RAM, 20 GB disk |
| Existing investment | Working Vite + TS + three.js + Vitest pipeline; 4.7 kLOC prototype ("Whispering Vale"); 16 test suites green; production build works |
| Verified today | `npm ci` succeeds; `tsc`/`vitest`/`vite build` available; Node executes `.ts` scripts directly (used by the content factory) |

Consequences: any engine whose editor or toolchain must be downloaded from a
non-allow-listed host, or that requires interactive GUI authoring, cannot be the
primary production loop here. Headless, scriptable, npm-installable toolchains win.

## 3. Candidates

### 3.1 three.js + TypeScript (incumbent) — ✅ SELECTED

- **2.5D & camera:** orthographic tilted camera, sprite billboards, tile geometry —
  exactly the HD-2D/2.5D recipe (pixel sprites inside a lit 3D scene). Full control
  of a low internal render resolution upscaled with `image-rendering: pixelated`.
- **Pixel art:** Canvas2D-driven procedural generators → `CanvasTexture` with
  `NearestFilter`. Sprite sheets, atlases, palettes all in-house and testable
  headless (pure pixel-buffer functions).
- **3D & animation:** low-poly props, animated water/flags, day/night lighting, fog,
  blob shadows; skeletal animation possible later via three's animation system.
- **Content databases:** JSON shards + typed loader; 1.7 k species / 1 k characters
  are small data (< 15 MB) — trivial for browsers, trivially testable in Vitest.
- **Export:** browser build via Vite (zero extra toolchains); Electron/Tauri wrap
  possible later. Desktop-native is *optional* per mission; web is acceptable.
- **Performance:** low-res render target keeps GPU cost tiny; instancing/batching for
  tiles and props.
- **Workflow:** hot-reload dev server + live preview in this environment (verified
  pattern already used by the repo); tests run headless.
- **License:** MIT (three.js), MIT (Vite), MIT (Vitest) — see THIRD-PARTY-LICENSES.
- **Weaknesses (accepted):** no scene editor (worlds are code/data — fine for a
  procedural tile world); no built-in skeletal rig tooling (2.5D art direction uses
  pixel-art rigs, not 3D skeletons); everything must be wired by hand.

### 3.2 Godot 4 (leading external candidate) — ❌ not selected (documented)

Investigated: MIT license, excellent 2D/3D hybrid support, GDScript, strong editor,
web export via single-threaded templates, headless CLI (`godot --headless`) for CI,
GUT for tests. Community/docs are first-class.

Reasons for rejection **in this project/environment**:

1. **Toolchain availability.** The Godot editor binary (~60 MB) and export templates
   (1.35 GB for all platforms of a recent 4.x, per community CI notes) are hosted
   outside the allowed hosts (`godotengine.org` / GitHub release assets are large and
   not part of the npm/pypi allow-list). A partial fetch of one web template is
   possible via third-party mirrors, but this adds a fragile, unverifiable dependency
   to the critical path.
2. **Zero existing Godot investment vs. a working stack.** Migration means rewriting
   ~5 kLOC of proven TS systems (RNG, noise, save, audio, tests) in GDScript and
   rebuilding the test suite with third-party frameworks, *before* a single MYTHWEAVE
   feature exists. The mission says: do not migrate merely because another engine
   looks attractive; migrate only if justified. The justification is not there —
   three.js covers every stated need for this art direction.
3. **No visual iteration loop here.** Godot's value is its editor; without a display
   the agent can only run headless scripts, while the human player previews a web
   build anyway. The web preview loop (dev server → browser) is already proven.
4. **Content-heavy design.** MYTHWEAVE is data-driven (1.7 k species tables, JSON
   shards, generated content + validation tests). That pipeline is natural in TS/Node
   and awkward in GDScript without the same test infrastructure.
5. **License is not a differentiator** — both MIT.

When Godot *would* be right: a project whose core is physics-heavy 3D action, that
needs the editor for level authoring, with a human artist/designer driving it on a
real desktop. Not this project, not in this environment.

### 3.3 Babylon.js — ❌

Mature MIT WebGL engine with a great inspector. Same category as three.js, but the
repo already invests in three.js, and nothing in the 2.5D pixel-HD recipe is easier
in Babylon. Switching = pure cost.

### 3.4 Bevy (Rust) — ❌

Elegant ECS, MIT/Apache. Hard-blocked here: `cargo` pulls crates from `crates.io`,
which is **not** in the network allow-list (only npm/pypi/github). Even with source
on GitHub, the dependency graph cannot be fetched. Also discards the entire TS
codebase and test suite.

### 3.5 Sculta (formerly Forma) — ⚠️ investigated for *assets*, not as engine

`github.com/wrong-nebula/sculta`: ~1.7 MB pure-Rust headless polyhedral modeling
engine (CLI/WASM/MCP), manifold CSG, GLB/OBJ/STL export, zero-GPU studio renderer,
MIT-licensed core, also published on npm (`sculta-3d`, zero-install WASM).
Findings: impressive for hard-surface props/CAD-like meshes and agent-driven mesh
pipelines; **not a fit for MYTHWEAVE's primary art**, which is 2D pixel sprites and
painted tiles (silhouette, palette, animation frames — not B-rep geometry). It could
later generate a few3D props (e.g. stylised dungeon meshes) via its npm WASM build;
recorded in `docs/ASSET-PIPELINE.md` as an optional tool. No paid tiers involved.

### 3.6 Other (surveyed briefly)

| Option | Verdict |
|---|---|
| Phaser / PixiJS (pure 2D) | Capable, but the mission explicitly wants *2.5D*: sprites integrated into 3D space with lighting/fog/camera depth. Pure 2D canvases dodge the brief. |
| PlayCanvas | Web editor is SaaS; offline/agent workflow weaker than Vite. |
| Unity / Unreal | Proprietary, paid tiers, not open-source — excluded by mission rules. |
| Craft (voxel), etc. | Wrong visual direction (mission excludes voxel-survival looks). |

## 4. Decision

**Selected stack:** TypeScript (strict) · Vite · three.js · Vitest · Canvas2D
procedural art · JSON content shards · WebAudio synth. Retained from the existing
prototype: seeded RNG, value-noise, input manager, save pattern, procedural audio,
test discipline. Replaced: the infinite 3D terrain/chunk pipeline (Whispering Vale's
flight/riding experiment) with a tile-based 2.5D world renderer; the 4-species table
with the generated 1.7 k content factory.

A small **technical prototype** (visual slice: orthographic pixel-rendered tile world
with sprites, lighting and fog) is built first and captured in `docs/VISUAL-DIRECTION.md`
before mass asset production — per mission instruction.

## 5. License summary

| Component | License | Use |
|---|---|---|
| three.js | MIT | rendering |
| Vite | MIT | build |
| Vitest | MIT | tests |
| TypeScript | Apache-2.0 | language |
| @fontsource/press-start-2p, silkscreen | OFL-1.1 | UI fonts |
| Sculta | MIT (not currently linked) | optional asset tool |
| All generated content/art | CC0 / project-original | game content |

Full register: `docs/THIRD-PARTY-LICENSES.md`.
