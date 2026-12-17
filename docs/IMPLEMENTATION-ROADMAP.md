# IMPLEMENTATION-ROADMAP — MYTHWEAVE: The Living Bestiary

Branch of record: `arena/05d66577-3d-game-rece` (session branch; it does not
rename and no other branch is touched). Base: `main` @ `20faba3`.

## 0. How to run

```bash
npm ci
npm run dev        # play at http://localhost:5173/  (also the live preview)
npm run verify     # regenerate content + all tests + production build → docs/
```

## 1. Phases — completed in this branch

| # | Phase | Evidence |
| --- | --- | --- |
| 1 | Engine evaluation & vision | `ENGINE-EVALUATION.md`, `GAME-VISION.md` (Godot investigated; TypeScript/Vite/three chosen; retro HD-2.5D direction) |
| 2 | Content factory | `tools/generate/**` — 1,710 species · 1,085 characters · 359 items · 208 recipes · 312 moves · 120 abilities · 132 quests · 51 dialogue graphs · 9 towns · 10 biomes — 97 files, deterministic |
| 3 | Battle engine | `src/game/engine.ts` — type chart (18 types), statuses, weather, crits, STAB, AI scoring, capture formula, exp/level/evolution, rewards; verified by `tests/battle.test.ts` |
| 4 | Procedural art | `src/art/**` — every sprite generated in code (64×64 creature fronts, 32×48 overworld actors, 48×48 portraits) |
| 5 | Run state & persistence | `src/game/state.ts` + `src/game/save.ts` (quest notify/auto-complete, dex, skills, event of the run, versioned save) |
| 6 | World renderer | `src/render/worldView.ts` — tile composite, day/night grade, weather, POIs, stations, hints |
| 7 | UI layer | title, dialogue (typewriter, effects, seedable), battle (full menu loop), menu (party/dex/bag/quests/save + shop/storage/board/craft/travel) |
| 8 | Orchestrator | `src/main.ts` — movement, collision, encounters, interactions, battles, endings, auto-save |
| 9 | Verification | 21 test suites / 153 tests incl. a **jsdom end-to-end smoke** (boot → starter → world → menu → dex → battle → save) |
| 10 | Deployable web build | Vite → `docs/`, GitHub Pages (legacy /docs) serves the playable bundle |

## 2. Phases — planned (honest backlog)

Priority order for the next vertical slice:

1. **Audio** — reuse prototype `src/audio/synth.ts` (WebAudio, license-clean):
   overworld themes per town, battle stingers, capture chime.
2. **Movement polish** — sprite bob/shadow, door transitions, NPC idle pacing,
   minimap from visited flags.
3. **Content depth** — daily bounties, breeding (already schema-ready),
   evolution-by-location, faction reputation vendors, legendary schedules.
4. **Battle depth** — double battles (engine already has the concept in data),
   move relearn/TM UI, held-item effects (item kinds exist), status VFX.
5. **HD-2D push** — optional three.js backdrop (post-processing: DOF, bloom),
   keeping the sprite/data layer identical.
6. **Accessibility** — remappable keys, colour-blind type glyphs, text speed
   slider, screen-reader labels on battle actions.

## 3. Branch / deploy notes

- `main` (prototype "Whispering Vale") is untouched; the 3D prototype entry
  is preserved as `src/main-prototype.ts`.
- GitHub Pages serves `/docs` on the default branch; this branch's commits
  update it when merged/pushed per repo settings. `docs/index.html` **is** the
  game; Markdown docs sit beside it.
- No other branches, remotes, visibility or settings were modified.
