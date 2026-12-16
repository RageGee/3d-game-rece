# Next-Phase Capability Audit

**Date:** 2026-12-16 · **Branch:** `arena/82629c8a-dtf-auto-prep` · Every item below was
probed in this session; nothing is assumed from reference catalogues.

## 1. Agents & orchestration

| Capability | Status | Notes |
|---|---|---|
| Single orchestrating coding agent (me) | ✅ Available | Code, tests, docs, research, git/gh, previews |
| Agent-to-agent delegation / sub-agents | ❌ None | No delegation tool exists in this environment |
| Parallel tool calls within one agent | ✅ Available | Batched bash/fetch/search calls |
| Code-review / testing / debugging agents | ❌ None | Done by the orchestrator (audit + vitest + tsc) |
| Game-dev / 3D-asset specialist skills | ❌ None installed | No skill marketplace; expertise is applied directly |

## 2. MCP servers & connectors (actually connected)

| Connector | Status | Scope |
|---|---|---|
| Notion | ✅ Enabled (read/write) | Pages, blocks, databases, comments, search — supplementary tracking only per project rules |
| Google Drive | ✅ Enabled (read/write) | Files, folders, upload/download, permissions — supplementary assets/backups only |
| GitHub MCP | ❌ Not present | GitHub works via `git` + `gh` CLI (authenticated as RageGee) |
| Browser/Playwright MCP | ❌ Not present | No browser automation; **no headless WebGL** — rendering is verified only by the user in the live preview |
| Three.js / 3D / Photopea / audio MCPs | ❌ Not present | Not available; catalogues naming them are not evidence |

## 3. CLI tools & runtimes (probed with `command -v`)

| Tool | Status | Use |
|---|---|---|
| Node.js 22.22.3 / npm 10.9.8 | ✅ | Build/test toolchain (three 0.187, TypeScript 7, Vite 8, Vitest 5) |
| Python 3.11.2 | ✅ | Research scripting (CSV/JSON parsing of PokeAPI data) |
| git / gh | ✅ | Repo operations, authenticated |
| ImageMagick `convert` | ✅ | Texture/image processing (procedural texture pipeline possible) |
| **`sculta-3d` via npx (npm)** | ✅ **Verified running (v0.4.7)** | Headless 3D modeling engine → GLB/OBJ/STL export + PNG renders (see resource research; GPL tool, build-time use only) |
| cargo / rustc | ❌ | Sculta native build unavailable; npm WASM distribution used instead |
| ffmpeg, whisper.cpp, yt-dlp, demucs, PySceneDetect | ❌ | No audio/video production chain |
| resvg, svgo, inkscape, blender, gltf-transform, gitleaks | ❌ | Not installed |

**Network:** sandboxed bash reaches only github.com / api.github.com / codeload.github.com /
registry.npmjs.org / pypi.org / files.pythonhosted.org. Server-side `fetch_page` /
`web_search` / `image_search` can research wider web (verified). `pokeapi.co` is NOT
reachable; PokeAPI research is done against the GitHub data repository.

## 4. Arena media tools (session tools)

| Tool | Status | Game use |
|---|---|---|
| `generate_image` (text-to-image + image edit, options) | ✅ Available | Concept art for design docs; possible UI texture source (original output, no third-party IP) |
| `image_search` (web images → workspace) | ✅ Available | Visual research (used for silhouette analysis) |
| `generate_speech` / `add_voice` (TTS) | ✅ Available | Spoken voiceover only — **not suitable** for SFX/music; game audio is WebAudio-synthesized (original by construction) |
| `show_items` / `present_file` | ✅ | Presenting results |
| Background processes + live preview | ✅ | Dev server preview for manual verification |

## 5. GitHub / CI

- `git`/`gh` read-write as RageGee. GitHub Actions: **403 — not available**; CI cannot be
  relied on. Windows PowerShell verification is done independently by the user
  (`npm.cmd ci`, `npx vitest run`, `npm run build`).

## 6. Conclusion

The effective production pipeline is: **Node/TypeScript/Vite/Vitest + three.js runtime
procedural content + Sculta (npx, build-time mesh generation) + ImageMagick + WebAudio
synthesis + Arena image tools for design artifacts + Notion/Drive connectors for
supplementary tracking**. No paid services are required anywhere in this stack.
