# VISUAL-DIRECTION — MYTHWEAVE: The Living Bestiary

Art direction record for the vertical slice, synthesising the HD-2D / 2.5D
analysis (source: *A Look at HD-2D and 2.5D Video Games*, Medium — archived
takeaways in `GAME-VISION.md` §6) with what this codebase can render **today**
on a 2-core sandbox with no DCC tools.

## 1. What the genre reference says

| Property | HD-2D (Octopath lineage) | Flat 2.5D (feared failure mode) |
| --- | --- | --- |
| Camera | 3D scene, **orthographic** pixel-art sprites | flat billboards in a lit 3D box |
| Lighting | depth of field, bloom, vignette, warm/cool rim light | uniform ambient, sprites "pasted" |
| Palette | restrained per-biome ramps, one accent hue per scene | rainbow noise, no value grouping |
| UI | crisp, low-res fonts, hard pixel edges | default system UI |

The goal for MYTHWEAVE is the *feeling* of the first column — **depth, mood,
and pixel crispness** — achieved through a real-time renderer rather than
pre-rendered captures.

## 2. What ships in the vertical slice

- **World renderer** (`src/render/worldView.ts`): a **480×270 pixel buffer**
  scaled with `image-rendering: pixelated`. Terrain is generated from a
  deterministic height/biome field, composited from four seasonal tone ramps,
  and lit by a **day→night colour-grade** (dawn → noon → dusk → night tints
  multiplied over the buffer). Weather (rain/snow/sand lines) and stars at night
  ride on top. Roads and town cobble get dithered edge blending so the world
  reads as *painted tiles*, not a grid.
- **Sprites**: every creature (1,710 species) and character (1,085 personas)
  is drawn by code (`src/art/creatureArt.ts`, `src/art/characterArt.ts`) into
  8-bit buffers with **symmetry, 3-shade ramps, silhouette-first shapes and a
  single accent hue** — the discipline that keeps a large bestiary legible.
- **UI**: `src/styles.css` — hard 1–2 px borders, Press Start 2P for display,
  Silkscreen for body, no border-radius over 6 px, no drop shadows other than
  hard 2 px offsets. The UI is deliberately *cartridge-era*, so the crisp pixel
  world and the chrome agree.

## 3. Rules (the "bible" in five lines)

1. **One accent hue per scene** (rift violet, hearth amber, aether cyan…);
   everything else stays within the biome's ramp.
2. **Value before hue** — every sprite must read in silhouette at 1× scale.
3. **Never upscale a sprite with smoothing**; scaling is integer-only.
4. **Light is narrative** — night is not "darker blue", it is a grade with a
   different accent (lantern gold vs moon silver).
5. **No borrowed shapes** — silhouettes are generated from our own archetypes,
   never traced from existing creature games.

## 4. Deliberate deviations & future work

- The slice is **ortho 2.5D**, not true 3D with DOF — chosen for determinism,
  testability and zero asset budget. The path to full HD-2D (three.js scene
  behind the same sprite system) is documented in `ENGINE-EVALUATION.md`
  §"incremental 3D" and keeps the content/data layer untouched.
- Parallax layers, blob shadows under overworld avatars, and a lighting pass
  (torch cones, rift glow) are roadmap items — see `IMPLEMENTATION-ROADMAP.md`.
