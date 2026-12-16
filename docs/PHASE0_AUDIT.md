# Phase 0 — Discovery & Resource Audit

**Project:** Infinite Procedural 3D Creature Adventure (first region: *Whispering Vale*)
**Date:** 2026-12-16 · **Status:** complete
**Repository:** https://github.com/RageGee/DTF_Auto_Prep (branch `arena/82629c8a-dtf-auto-prep`)

---

## 1. Repository assessment

| Item | Finding |
|---|---|
| Repository | `RageGee/DTF_Auto_Prep` — confirmed as the designated workspace |
| Prior contents | 2 stub files (`README.md`, `readme.md`, ~60 bytes total) — nothing worth preserving |
| Access | Read/write via local git checkout + authenticated `gh` CLI (user `RageGee`) |
| Branch | `arena/82629c8a-dtf-auto-prep`, branched from `main` @ `7ed7c9a` |
| Actions | GitHub Actions API returns **403 (not accessible by integration token)** — CI is NOT available and must not be relied on |

## 2. Tool capability matrix

| Capability | Status | Notes |
|---|---|---|
| Read/create/edit/delete repo files | **Available** | Full filesystem + git in the sandbox checkout |
| Create commits / branches / push | **Available** | `git` + authenticated `gh`; push to the working branch confirmed |
| GitHub issues / PRs | **Available** | `gh` CLI works (not needed for early phases) |
| GitHub Actions / CI | **Unavailable** | 403 on Actions permissions; no CI assumption made |
| Install dependencies (npm) | **Available** | `registry.npmjs.org` reachable; `npm install` verified |
| Install dependencies (pip) | **Available** | `pypi.org` / `files.pythonhosted.org` reachable (unused so far) |
| Execute TypeScript/JavaScript | **Available** | Node.js v22.22.3, npm 10.9.8 |
| Type checking | **Available** | TypeScript 7.0.2 (`tsc --noEmit` verified clean) |
| Unit tests | **Available** | Vitest 5.1.2 — 24/24 passing at audit time (62/62 as of the Phase 5 verification, 2026-12-16) |
| Production build | **Available** | Vite 8.4.4 build verified (139 KB gzip) |
| Dev server / live preview | **Available** | Vite dev server on 0.0.0.0:5173, live preview proxied to the user's browser |
| Headless browser / WebGL test automation | **Unavailable** | Browser binaries cannot be downloaded (network restricted to GitHub/npm/PyPI). Rendering verified by the human in the live preview |
| General internet access | **Restricted** | Only `github.com`, `api.github.com`, `codeload.github.com`, `registry.npmjs.org`, `pypi.org`, `files.pythonhosted.org` |
| Public REST APIs (e.g. pokeapi.co) | **Unavailable at runtime** | Host not reachable from the sandbox; GitHub-hosted data is reachable |
| Notion integration | **Available** | Full page/database CRUD — used only for supplementary tracking |
| Google Drive integration | **Available** | File upload/list/share — optional asset backup only |
| Asset-generation APIs / paid services | **Unavailable** | Not present; not required by the design |
| Deployment platform | **Not configured** | Game is playable via local dev server / preview; static `dist/` build can be hosted anywhere later (GitHub Pages is a candidate) |

## 3. Research foundations

### 3.1 PokeAPI ([PokeAPI/pokeapi](https://github.com/PokeAPI/pokeapi))

* **License:** BSD-3-Clause (covers the *API code and dataset compilation*).
* **IP caveat:** Pokémon names, designs and artwork are Nintendo/Game Freak/Creatures property. BSD does **not** grant rights to the Pokémon IP. Usable as a **data-schema reference** only.
* **Structure:** Django REST service; relational data in `data/v2/csv` (pokemon, stats, types, abilities, moves, evolution chains, habitats, egg groups…).
* **Relevance to us:** a proven model for data-driven creature definitions — species → stats/abilities/evolutions/habitats with join tables. Our creature system will use an **original, simplified schema** (species id, archetype, size, stats, capabilities, habitat, behaviour profile) so it can never become dependent on Pokémon data.
* **Runtime use:** none. `pokeapi.co` is unreachable from the sandbox and the core game must not depend on it.

### 3.2 Voidlight ([kevintngo/voidlight](https://github.com/kevintngo/voidlight))

* **License:** **NONE** — no license file, no README. Default copyright applies → **no code or asset reuse is permitted**.
* **Contents:** a single-page browser 3D game in plain JavaScript (~380 KB source): engine, procedural textures/geometry, theme system, deck/level generation, hero, monsters, bosses, world streaming, monster AI ("brain"), audio, mobile controls.
* **Relevance to us:** reference-only confirmation that rich procedural 3D games run well in-browser from a single static bundle. Architectural *ideas* (per-system modules, procedural assets, tiered AI, mobile input layer) are being implemented independently. **Zero lines copied.**

## 4. Dependency & licensing assessment

| Dependency | Version | License | Purpose |
|---|---|---|---|
| three | 0.187.x | MIT | WebGL rendering |
| @types/three | 0.187.x | MIT | Types |
| typescript | 7.0.x | Apache-2.0 | Language / type check |
| vite | 8.4.x | MIT | Dev server + build |
| vitest | 5.1.x | MIT | Unit tests |

All permissive, free, offline-installable via npm. **No paid services, no API keys, no runtime network calls.** Everything the game needs is generated procedurally at runtime (terrain, creature models, vegetation) — no third-party asset packs, so no asset-licensing exposure.

## 5. Technical feasibility

* **Rendering:** three.js over WebGL2 (baseline); the build target is ES2022 and avoids WebGPU-only features. Verified bundle + dev server work; final render verification happens in the user's browser via live preview (no headless WebGL in this environment).
* **Infinite world:** deterministic seeded noise + analytic height field + chunk streaming/unloading — covered by unit tests (determinism, river carving, biome rules).
* **Creatures:** original procedural low-poly models (primitives assembled at runtime) with shared animation conventions; data-driven species table. No external 3D assets required.
* **Persistence:** `localStorage`/`IndexedDB` (browser-local) — no backend.
* **Performance:** merged chunk geometry, vertex colours (no texture bandwidth), distance streaming, shadow camera limited to a small box around the player; measurable once running.

## 6. Proposed implementation plan (refined)

| Phase | Deliverable | Status |
|---|---|---|
| 0 — Discovery & audit | This report | **done** |
| 1 — Foundation & prototype | Renderer, third-person controller + camera, seeded procedural terrain, chunk streaming, water, sky | **done** (playable in preview) |
| 2 — Living landscape | Trees/rocks/grass instancing, day/night, atmosphere polish | next |
| 3 — Living creatures | Original procedural creatures, wander/flee AI, interaction, capture, party | planned |
| 4 — Creature-powered exploration | Riding + one traversal ability, environmental obstacle | planned |
| 5 — Persistence & game loop | Save/load (localStorage), progression, discovery records | planned |
| 6 — World expansion | More biomes/creatures/abilities, caves, weather, construction | future |

**First playable milestone (Part 8.1 checklist):** launch → move → camera → real 3D world → procedural terrain → creatures → behaviour → interaction → capture → party → one traversal ability → one environmental interaction → local save. Progress against this checklist is tracked in `docs/ROADMAP.md`.

## 7. Immediate blockers

*None blocking development.* Known limitations (documented, worked around):

1. **No headless WebGL verification** — rendering must be eyeballed in the live preview by the user. Logic is unit-tested.
2. **GitHub Actions unavailable** — testing/building happens in-sandbox instead; a `dist/` build is committed only as needed and deployment is deferred.
3. **Restricted network** — no runtime API calls possible; the game is fully offline-capable by design (which the charter requires anyway).
4. **No licensed 3D asset library** — solved with the procedural asset pipeline (original models generated in code).
