# Whispering Vale

**An infinite procedural 3D creature adventure — playable in your browser.**

Explore a living valley of forest, river and mountain. The world generates
procedurally from a seed and streams endlessly in every direction. Creatures,
their abilities, and creature-powered exploration are the heart of the game —
this repo is the evolving home of the whole project, from first prototype to
the full vision.

> **Current build: Phase 6 + next-phase upgrade.** Explore the procedural
> valley, meet and befriend creatures into a party, ride a Stoneling, smash
> the boulder gate or cut the vine thicket, fly on a Gustwing, track your
> discoveries in the journal, and play through a full day/night cycle — with
> synthesized ambience and sound. Progress saves automatically. See the
> roadmap for what's next.

## 🌐 Live site

The game is deployed on **GitHub Pages**: <https://ragegee.github.io/3d-game-rece/>

Pages (legacy "deploy from branch" mode) serves the `docs/` folder of this
repository — GitHub cannot run a build step without Actions, so the production
build is committed there. After changing the code:

```
npm run pages:build   # builds and stages the site into docs/
```

then commit and push; Pages rebuilds automatically. The build uses relative
asset URLs (`base: './'` in vite.config.ts), so it keeps working if the
repository is renamed again.

## Quick start

```bash
npm install        # installs three, vite, typescript, vitest
npm run dev        # starts the dev server -> http://localhost:5173
```

Open the printed URL (or the live preview link), click **CLICK TO EXPLORE**,
and play. Optional: `http://localhost:5173/?seed=my-world` loads a different
deterministic world.

### Other commands

```bash
npm test           # unit tests (16 suites: rng, noise, terrain, vegetation, species, creature, party, spawner, obstacle, save, flight, sky, discovery, abilities, audio, models)
npm run build      # type check + production build into dist/
npm run preview    # serve the production build locally
```

## Controls

| Input | Action |
|---|---|
| **W A S D** / arrows | Move |
| **Shift** | Sprint (gallop while riding; descend / dive in flight) |
| **Space** | Jump (swim up in water; take off while riding a flying mount) |
| **Mouse** | Look around (click the canvas to capture the cursor) |
| **Mouse wheel** | Zoom camera |
| **E** (hold) | Befriend a nearby creature |
| **R** | Ride / dismount a rideable companion |
| **F** | Use a companion's ability (smash boulders / cut vines) |
| **1 – 4** | Select the active party member |
| **J** | Discovery journal |
| **K** | Save progress |
| **M** | Mute / unmute sound |
| **H** | Toggle the help bar |
| **N** | Fresh world (on the title screen) |
| **Esc** | Release the cursor |

## What's in the game today

* Seeded, deterministic procedural terrain — rolling hills, a meandering river,
  a north-biased mountain range, biome colouring (shore/grass/forest/rock/snow).
* **Full day/night cycle** (8 real minutes per day): sun and moon arcs, dusk
  and dawn sky palettes, stars at night, moonlit darkness, in-game clock.
* Infinite chunk streaming: the world builds around you and unloads behind you.
* Third-person character with running, sprinting, jumping, slope sliding and
  buoyant swimming.
* **4 original creatures** (Mossling, Gustwing, Stoneling, Brookskip) with
  procedural models, distinct silhouettes and behaviour-driven AI — shy species
  flee, curious species approach, all wander and rest.
* **Befriending & party**: hold **E** near a creature to recruit it (max 4),
  followers trail behind you, **1-4** selects the active companion.
* **Discovery journal** (**J**): every species you sight is logged with its
  behaviour, habitat and abilities; befriending completes the entry.
* **Capability-based obstacles**: a Stoneling **smashes** the boulder gate, a
  Mossling **cuts** the vine thicket — one problem, multiple creature solutions.
* **Creature-powered exploration**: press **R** to ride a Stoneling (faster
  travel), press **F** near the boulder gate to smash the blocked shortcut.
* **Creature-powered flight**: recruit a **Gustwing**, press **R** to mount,
  **Space** to take off, then fly freely in 3D — **Space/Shift** to climb and
  dive, camera-relative steering, terrain clearance and safe landings
  (physics-limited: climb rate, ceiling, stall — no stamina).
* **Save/load**: autosaves to your browser (localStorage); **K** saves, **N**
  on the title screen starts a fresh world. `?seed=word` loads a chosen world.
* **Procedural audio** (**M** mutes): synthesized wind ambience, day birdsong,
  night crickets, footsteps, interaction sounds — zero audio files.
* Instanced vegetation: pines and broadleaf trees, rocks and grass, placed
  deterministically per chunk (they regrow identically).
* Stylized atmosphere: gradient sky dome, sun with soft shadows, fog, animated water.
* Live HUD: position, biome, party panel, interaction prompts, FPS.

## Project layout

```
src/core/       game loop, seeded RNG, input
src/world/      noise, terrain, chunk streaming, vegetation
src/player/     movement controller, camera rig, explorer character
src/render/     sky & water
src/ui/         HUD
tests/          headless unit tests (Vitest)
docs/           PHASE0_AUDIT.md, ARCHITECTURE.md, ROADMAP.md
CHANGELOG.md    release history
```

## Development status & roadmap

See [docs/ROADMAP.md](docs/ROADMAP.md) for the full phase plan and honest
status markers, and [CHANGELOG.md](CHANGELOG.md) for what landed when.
Design principles (deterministic world, data-driven creatures, offline-first)
are documented in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
The Phase 0 capability/licensing audit is in [docs/PHASE0_AUDIT.md](docs/PHASE0_AUDIT.md).

**Verified:** type check, unit tests (**112 passing** across 16 suites), production build, dev server.
**Unverified (no headless WebGL here):** in-browser rendering is verified
manually via the live preview. See [docs/PHASE5_VERIFICATION.md](docs/PHASE5_VERIFICATION.md)
for the full verification report.

## Tech stack

TypeScript + Vite + three.js (WebGL2) + Vitest. All dependencies are
permissive-licensed (MIT/Apache-2.0), free, and the game makes **zero runtime
network calls** — everything is generated procedurally in the browser.

## License

This project's original code is released under the [MIT License](LICENSE).
Third-party dependencies keep their own licenses (see `docs/PHASE0_AUDIT.md`).
No Pokémon or other third-party IP is included; all creatures and assets are
original and generated procedurally.
