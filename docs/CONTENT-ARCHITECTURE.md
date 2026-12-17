# CONTENT & TECHNICAL ARCHITECTURE — MYTHWEAVE

## 1. Shape of the system

```
tools/generate  ──buildContent()──►  public/data/**  (97 JSON files, deterministic)
                                        │
                                        ▼  src/game/content.ts (loader + ContentDB)
src/main.ts  ── state machine ──►  src/game/state.ts   (run state, quests, dex)
        │                          src/game/engine.ts  (pure battle engine)
        │                          src/game/save.ts    (localStorage v1)
        ├─► src/render/worldView.ts   (480×270 pixel buffer world)
        ├─► src/ui/*                  (title, dialogue, battle, menu)
        └─► src/art/*                 (procedural sprites)
```

**Rule of thumb:** data is generated offline, loaded at boot, mutated only in
`state.ts`, and *simulated* only in `engine.ts` — which never touches the DOM.

## 2. Modules

| Module | Responsibility | Notes |
| --- | --- | --- |
| `tools/generate/**` | Schema-constrained content factory | `buildContent()` / `serializeBundle()` / `buildManifest()` |
| `src/game/content.ts` | Fetch + index data under `import.meta.env.BASE_URL + 'data/'` | `ContentDB` with `byId` indexes |
| `src/game/engine.ts` | Turn resolution: damage, STAB, crits, weather, status, AI, capture, exp, evolutions, rewards | 100 % deterministic given `mulberry32` |
| `src/game/state.ts` | `GameState`: party/box/inventory/dex/quests/flags/skills/standing, event of the run, notify pipeline | `newGame`, `notifyQuests`, `applyEffect` |
| `src/game/save.ts` | Versioned localStorage save (`mythweave-save-v1`) | validated on load |
| `src/render/worldView.ts` | Terrain composite, day/night grade, weather, POI + station glyphs, sprite blitting | camera follows player |
| `src/ui/*` | DOM screens; `dialogue.ts` and `battle.ts` are RNG-seeded (testable) | one root element per `el()` |
| `src/main.ts` | Orchestrator: mode machine, input, wiring, auto-save | `boot→title→world⇄dialogue⇄battle⇄panel`, `ending` |

## 3. Battle data flow

`startBattle` (main) → `createBattle` (engine) → UI renders → `battleAction`
→ `takeTurn` (engine; events for logs) → `endOfTurnStatus` →
`applyExp` / `checkEvolution` → `onEnd(result, state)` (main) → rewards,
quest `notify`, dex/party mutations, save.

Persistent HP lives in `CreatureInstance.hp` (missing = full) and is synced
back after every turn (`syncBattleHp`), so the party carries damage across
battles exactly like the field demands.

## 4. Determinism

- Content: fixed seed → byte-identical `public/data` (verified by
  regenerate-and-diff in the test suite).
- Battles/dialogue: seeded `mulberry32` per battle (`Date.now ^ hashName(id)`)
  or per dialogue open; the same seed reproduces the same logs.
- Overworld draw and input are frame-driven; encounter rolls consume the
  run's main RNG (documented in save).

## 5. Persistence

`GameState` is JSON-serializable by construction; `save.ts` stores version 1
with a loader that rejects unknown versions and structural mismatches.
Auto-save fires on: new game, continue, every 60 s, and after battle,
catch, gather, heal and travel.

## 6. Build & deploy

- `npm run dev` → Vite dev server (0.0.0.0:5173, any host allowed for the
  preview proxy).
- `npm run build` → typecheck + bundle into **`docs/`** (GitHub Pages folder,
  `base: './'` so the same bundle works at preview root and under the
  `/3d-game-rece/` subpath; `emptyOutDir: false` preserves Markdown docs).
- `npm run verify` → generate + test + build (the CI-shaped gate).
