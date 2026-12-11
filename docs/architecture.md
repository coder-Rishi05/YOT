# Yot Architecture Overview

Yot is an Electron + React + TypeScript terminal emulator targeting **Windows 10/11** and **Linux (X11 & Wayland)** with sandboxed renderer isolation (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).

---

## 1. Process & Directory Layout

```text
src/
├── main/                       # Electron main process (Node.js + native modules)
│   ├── index.ts                # App lifecycle, BrowserWindow creation, IPC registration
│   ├── pty/pty-manager.ts      # node-pty lifecycle, IPC batching, watermark backpressure
│   ├── config/config-service.ts# JSONC load, atomic write, chokidar hot-reload
│   ├── search/
│   │   ├── search-engine.ts    # ripgrep file scanner + bitmask/fuzzysort FileSearchIndex
│   │   ├── search-worker.ts    # Node worker_threads host for FileSearchIndex
│   │   └── search-service.ts   # Main-process coordinator + shell/OS result actions
│   ├── shortcuts/              # App/folder/URL/command runner + Linux .desktop parser
│   ├── sprites/                # Built-in + user-imported sprite-sheet validation & loading
│   ├── window/bounds.ts        # Multi-display bounds validation & persistence
│   └── platform/               # OS adapters (windows/, linux/) selected by platform/index.ts
├── preload/index.ts            # Typed contextBridge exposing window.yot
├── renderer/                   # Sandboxed React + xterm.js UI
│   ├── App.tsx                 # Root shell, global shortcuts, lazy-loaded modals/drawers
│   ├── components/
│   │   ├── TerminalPane.tsx    # xterm.js instance, WebGL active-tab lifecycle, PTY acks
│   │   ├── TitleBar.tsx        # Mac-style traffic lights, tab bar, inline rename, drag reorder
│   │   ├── AnimeCompanion.tsx  # Canvas pixel sprite renderer with visibility pause & drag
│   │   ├── CrtOverlay.tsx      # Pointer-events-none scanline & vignette overlay
│   │   ├── FastSearchModal.tsx # Lazy-loaded Instant File Search modal (Ctrl+Shift+F / /find)
│   │   ├── ShortcutPalette.tsx # Lazy-loaded launcher palette (Ctrl+K)
│   │   ├── SettingsModal.tsx   # Lazy-loaded settings UI (Ctrl+,)
│   │   └── ThemeEditorDrawer.tsx # Lazy-loaded live Theme Studio
│   └── store/                  # Zustand stores (tabs-store, config-store, theme-store)
└── shared/                     # Shared TypeScript contracts & Zod schemas
    ├── ipc.ts                  # IPC channel names & YotApi interface
    ├── config-schema.ts        # Zod schema & JSONC parser/template renderer
    ├── themes.ts               # Built-in themes + contrast/color resolution
    ├── sprites.ts              # Sprite manifest schema & animation types
    └── shell-reactions.ts      # OSC 133;D exit-code parser & shell prompt snippets
```

---

## 2. Data & Control Flows

### Terminal Session & PTY Backpressure

1. `TerminalPane` creates an `xterm.js` `Terminal` (with `FitAddon`, `SearchAddon`, `Unicode11Addon`, `WebLinksAddon`, and active-tab-only `WebglAddon`) and invokes `window.yot.spawnPty(...)`.
2. `PtyManager` spawns the shell via `node-pty` (`useConpty: true` on Windows) and batches `onData` events up to `10 ms` or `65,536` chars (`MAX_BATCH_CHARS`), flushing the initial prompt chunk immediately.
3. Each flushed chunk increments `PtyFlowController` (`PTY_HIGH_WATERMARK = 524,288` bytes, `PTY_LOW_WATERMARK = 131,072` bytes). If unacknowledged bytes exceed the high watermark, `ptyProcess.pause()` throttles the PTY until `TerminalPane`'s `terminal.write(data, callback)` sends `pty:ack` back to main and drops unacknowledged bytes to the low watermark (`ptyProcess.resume()`).
4. Closing a tab or window calls `PtyManager.kill()` / `disposeAll()`, terminating the full process tree (`taskkill /T /F` on Windows, negative-PID `SIGTERM` on POSIX).

### Instant File Search

1. `SearchService` schedules initial indexing `500 ms` after the first `pty:data` event (with a `2,500 ms` fallback), spawning `search-worker` (`node:worker_threads`).
2. `scanFilesWithRipgrep()` runs `@vscode/ripgrep` (`rg --files`) over configured roots (`~` by default) while applying OS default exclusions and user `excludeGlobs`.
3. `FileSearchIndex` precomputes `Uint32Array` character bitmasks alongside `fuzzysort` snapshots so 150k-entry fuzzy and path queries run in single-digit milliseconds without blocking the main or renderer threads.

### Config Hot-Reload & Platform Isolation

- `ConfigService` reads/writes `config.jsonc` (`%APPDATA%\Yot\config.jsonc` on Windows, `$XDG_CONFIG_HOME/yot/config.jsonc` on Linux) atomically, watches for external edits via `chokidar`, and broadcasts `config:change` to the renderer while preserving the last valid config if a syntax/validation error occurs.
- OS-specific window flags, frameless chrome options, DWM acrylic/opacity vs. Linux X11/Wayland handling, shell discovery, and shortcut launching live behind `src/main/platform/windows/` and `src/main/platform/linux/`. See [window-chrome.md](./window-chrome.md) for compositor details.
