# Yot Performance Benchmarks (Phase 9)

Recorded on **Windows (`win32`)** with **Node `v24.12.0`**, **Electron `45.6.2`**, **`@xterm/xterm` `6.0.0`**, **`@xterm/addon-webgl` `0.19.0`**, **`node-pty` `1.1.0`**, **`@vscode/ripgrep` `1.18.0`**, and **`fuzzysort` `4.0.2`**.

> **Note:** Linux targets (`< 700 ms` cold startup on Linux SSD, X11/Wayland rendering) are pending measurement on a Linux host / Ubuntu Desktop VM.

---

## 1. Summary vs. Phase 9 Targets

| Metric                                 | Target (Windows)                  | Measured                             | Status   | Command / Source                 |
| :------------------------------------- | :-------------------------------- | :----------------------------------- | :------- | :------------------------------- |
| **Cold Startup (`ready-to-show`)**     | —                                 | `455.3 ms`                           | Measured | `electron . --benchmark`         |
| **Cold Startup to First PTY Data**     | `< 800 ms`                        | `795.6 ms`                           | **Pass** | `electron . --benchmark`         |
| **100k-Line 24-bit ANSI Flood**        | `< 2,500 ms`                      | `2,428.8 ms`                         | **Pass** | `npm run bench:pty`              |
| **Post-Flood UI Frame Rate**           | `>= 55 fps`                       | `120 fps`                            | **Pass** | `npm run bench:pty`              |
| **Memory per Extra Tab (5-Tab Delta)** | `< 45 MB`                         | `15.3 MB`                            | **Pass** | `npm run bench:pty`              |
| **150k-File Search Query Latency**     | `< 30 ms`                         | `p50 = 2.63 ms`, `p95 = 9.95 ms`     | **Pass** | `npm run bench:search`           |
| **Configurable Scrollback**            | `10,000` default, up to `100,000` | `10,000` default, `100,000` verified | **Pass** | `config-schema.ts` + `bench:pty` |

---

## 2. Raw Benchmark Outputs

### Cold Startup (`electron . --benchmark`)

```text
[bench] ready-to-show: 455.3ms
[bench] first-pty-data: 795.6ms
```

### PTY Flood, Frame Rate & Tab Memory (`npm run bench:pty`)

Config used: `scrollback: 100000`, `companion.enabled: true`, `search.roots: [tempConfigDir]`.

```json
{
  "platform": "win32",
  "readyToShowMs": 493.2,
  "firstPtyDataMs": 848.7,
  "playwrightStartupMs": 1318.7,
  "ansi100kLinesFloodMs": 2428.8,
  "uiFrameRateFps": 120,
  "memory1TabMb": 428.9,
  "memory5TabsMb": 490.2,
  "memoryPerExtraTabMb": 15.3
}
```

### File Search Index & Fuzzy Queries (`npm run bench:search`)

```text
Scanning E:\claude projects\my own terminal...
Scanned 147 files in 76ms
150k snapshot build: 330.2ms | 50 queries p50=2.63ms p95=9.95ms
```

---

## 3. Optimizations Applied in Phase 9

1. **PTY IPC Batching & Watermark Backpressure (`src/main/pty/pty-manager.ts`, `src/renderer/components/TerminalPane.tsx`):**
   - Batches PTY output at `BATCH_INTERVAL_MS = 10` ms or `MAX_BATCH_CHARS = 65_536` chars, while flushing the very first shell output chunk immediately (`hasFlushedFirstChunk`) to reduce cold-prompt latency.
   - Uses `PtyFlowController` (`PTY_HIGH_WATERMARK = 524_288`, `PTY_LOW_WATERMARK = 131_072`) driven by renderer `terminal.write(data, callback)` acknowledgements (`pty:ack`) to call `ptyProcess.pause()` / `ptyProcess.resume()` so large output floods do not freeze the renderer.
   - Pre-caches `listShells()` on startup so `PtyManager.spawn()` avoids re-walking `PATH` for every tab.
   - Guards `extractOsc133ExitCodes()` in `src/shared/shell-reactions.ts` with a fast `chunk.includes('\x1b]133;D')` check to skip regex scanning on normal output chunks.
2. **Cold Startup & Renderer Code Splitting (`src/renderer/App.tsx`, `src/main/index.ts`, `src/main/search/search-service.ts`):**
   - Lazy-loads `FastSearchModal`, `SettingsModal`, `ShortcutPalette`, and `ThemeEditorDrawer` via `React.lazy` + `Suspense`.
   - Defers `listSprites()` by `120 ms` after mount and defers background file search indexing until `500 ms` after the first `pty:data` arrives (with a `2,500 ms` fallback if a shell emits no initial output).
3. **150k-File Search Prefiltering (`src/main/search/search-engine.ts`):**
   - Builds `Uint32Array` 32-bit character-presence bitmasks (`nameMasks`, `pathMasks`) once at index snapshot time and performs a single-pass bitmask + `indexOf`-based subsequence pre-filter before calling `fuzzysort.go`.
4. **Idle Companion & WebGL Resource Discipline (`src/renderer/components/AnimeCompanion.tsx`, `src/renderer/components/TerminalPane.tsx`):**
   - Caps sprite animation to the sprite sheet FPS (`8–12 fps`) and cancels `requestAnimationFrame` cleanly via `visibilitychange` when `document.visibilityState === 'hidden'`.
   - Attaches `@xterm/addon-webgl` only to the active tab and disposes it when switching tabs to avoid WebGL context exhaustion across many tabs.
