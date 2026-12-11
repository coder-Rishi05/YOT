# Changelog

All notable changes to **Yot** are documented in this file.

## [0.1.0] - 2026-12-12

### Added

- **Native PTY Terminal (`node-pty` + `@xterm/xterm` + WebGL):** ConPTY on Windows (`pwsh`, `powershell.exe`, `cmd.exe`, `wsl.exe`) and `forkpty` on Linux (`/etc/shells`), 24-bit truecolor, Unicode 11, clickable URLs, scrollback search (`Ctrl+F`), and configurable scrollback (`10,000` default up to `100,000`).
- **Mac-Style Frameless Window & Multi-Tab Sessions:** Top-left traffic-light controls, drag/double-click titlebar, multi-display bounds persistence, Windows DWM snap/rounded corners, Linux X11/Wayland Ozone support, and multi-tab creation/switching/reordering/renaming (`Ctrl+Shift+T`/`W`, `Ctrl+Tab`, `Ctrl+1..9`, `F2`).
- **Theme Engine & Theme Studio:** 7 built-in themes (_Hacker Green_, _Dark Black_, _Retro Amber_, _Tokyo Neon_, _Sakura Pixel_, _GameBoy Pocket_, _Nordic Frost_), custom JSON themes, window opacity/blur, and live Theme Editor drawer.
- **JSONC Config & Settings UI:** Human-readable `config.jsonc` with `zod` validation, atomic writes, `chokidar` hot-reload, and a tabbed Settings modal (`Ctrl+,`).
- **OS Shortcuts & App Launcher (`Ctrl+K`):** Launch apps, folders, URLs, or commands via hotkeys, command palette, or `@alias` terminal commands, including Linux `.desktop` app discovery.
- **Instant File Search (`Ctrl+Shift+F` / `/find`):** Background `worker_threads` indexer powered by `@vscode/ripgrep` and `fuzzysort` + bitmask prefiltering (`p50 = 2.51 ms`, `p95 = 8.45 ms` on 150k entries), supporting `cd`, insert, copy, reveal, and open actions.
- **Pixel-Art Aesthetic & Anime Companions:** Pixel fonts (`VT323`, `Press Start 2P`, `Silkscreen`), toggleable Pixel Mode & CRT scanlines (`pointer-events: none`), 3 built-in CC0 sprites (_Bit-Neko_, _Cyber-Chan_, _Retro-Bot_), custom PNG sprite importer, and OSC 133 command reactions.
- **Performance & Packaging:** Watermark PTY IPC flow control (`pause()`/`resume()`), lazy-loaded modals, CLI flags (`yot [dir]`, `yot --search`), multi-size PNG/ICO icons, `electron-builder` NSIS/ZIP/AppImage/deb packaging, `electron-updater` GitHub Releases integration, and CI/Release GitHub Actions workflows.
