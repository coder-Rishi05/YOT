# Yot

> **A fast, GPU-accelerated, pixel-art terminal emulator for Windows and Linux — featuring animated 2D anime companions, a Mac-style frameless window, a live Theme Studio, and Instant File Search.**

> **Version:** `0.1.0` — All core phases (0–10) implemented for Windows 10/11 and Linux (X11 & Wayland).

---

## Features

- **Real OS Shells via Native PTY:** Connects to PowerShell (`pwsh` / `powershell.exe`), Command Prompt (`cmd.exe`), and WSL/WSL2 on Windows via ConPTY, and `bash`, `zsh`, `fish`, or any `/etc/shells` shell on Linux via `forkpty`, rendered with `@xterm/xterm` + WebGL.
- **Mac-Style Frameless Window & Multi-Tab Sessions:** Top-left traffic-light controls, smooth multi-tab management (`Ctrl+Shift+T`, `Ctrl+Shift+W`, `Ctrl+Tab`, `Ctrl+1..9`, `F2` rename, drag-to-reorder), and OS-tuned window chrome ([docs/window-chrome.md](./docs/window-chrome.md)).
- **Instant File Search (`Ctrl+Shift+F` or `/find`):** Background worker powered by `@vscode/ripgrep` + `fuzzysort` with bitmask prefiltering (`p50 = 2.51 ms`, `p95 = 8.45 ms` over 150k entries) to `cd`, insert, copy, reveal, or open files immediately.
- **7 Built-in Themes & Live Theme Studio:** _Hacker Green_, _Dark Black_, _Retro Amber_, _Tokyo Neon_, _Sakura Pixel_, _GameBoy Pocket_, and _Nordic Frost_, plus custom overrides, opacity/blur, and custom JSON themes.
- **Pixel-Art Mode, CRT Overlay & Anime Companions:** Pixel fonts (`VT323`, `Press Start 2P`, `Silkscreen`), non-blocking CRT scanlines, 3 original CC0 sprites (_Bit-Neko_, _Cyber-Chan_, _Retro-Bot_), custom PNG sprite importer, and optional OSC 133 command reactions ([docs/sprite-format.md](./docs/sprite-format.md)).
- **OS-Native Shortcuts & Launcher (`Ctrl+K`):** Bind keyboard shortcuts or `@alias` commands to apps, folders, URLs, or commands (with Linux `.desktop` app discovery).
- **JSONC Config + Hot Reload:** Commented `config.jsonc` at `%APPDATA%\Yot\config.jsonc` (Windows) or `$XDG_CONFIG_HOME/yot/config.jsonc` (Linux) with `Ctrl+,` Settings UI and automatic `electron-updater` checks.

---

## Default Keyboard Shortcuts

| Action                       | Shortcut                                   |
| :--------------------------- | :----------------------------------------- |
| New Tab / Close Tab          | `Ctrl+Shift+T` / `Ctrl+Shift+W`            |
| Next / Previous Tab          | `Ctrl+Tab` / `Ctrl+Shift+Tab`              |
| Jump to Tab 1–9 / Rename Tab | `Ctrl+1..9` / `F2`                         |
| Copy / Paste                 | `Ctrl+Shift+C` / `Ctrl+Shift+V`            |
| Find in Terminal Scrollback  | `Ctrl+F`                                   |
| Instant File Search          | `Ctrl+Shift+F` (or type `/find` in prompt) |
| Shortcut Launcher Palette    | `Ctrl+K`                                   |
| Settings                     | `Ctrl+,`                                   |

---

## CLI Usage

```bash
# Open Yot in the current directory
yot .

# Open Yot in a specific project folder
yot /path/to/project

# Open directly into Instant File Search
yot --search

# Print CLI help or version
yot --help
yot --version
```

---

## Installation & Platform Notes

### Windows 10 / 11

- Run `Yot-Setup-0.1.0.exe` (per-user NSIS installer — no admin UAC prompt required).
- The installer adds Start Menu & Desktop shortcuts, the _"Open Yot Here"_ Explorer context menu entry, and registers `yot` on your user `PATH`.
- **Unsigned Beta Builds:** If Windows SmartScreen warns _"Windows protected your PC"_ on an unsigned installer, click **More info → Run anyway**.

### Linux (Ubuntu / Debian / Fedora / Arch)

- **`.deb` package:** `sudo apt install ./yot_0.1.0_amd64.deb` (installs `/usr/bin/yot`, desktop entry with `StartupWMClass=Yot`, and multi-size icons).
- **`AppImage`:** `chmod +x Yot-0.1.0.AppImage && ./Yot-0.1.0.AppImage`.
  - **Ubuntu 24.04+ AppArmor note:** If unprivileged user namespaces are restricted for AppImages, either install the `.deb` package or run `./Yot-0.1.0.AppImage --no-sandbox`.

---

## Development & Packaging

```bash
# Install dependencies (requires MSVC Build Tools on Windows or build-essential on Linux for node-pty)
npm ci

# Run in development mode
npm run dev

# Quality checks & tests
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e

# Benchmarks
npm run bench:search
npm run bench:pty

# Build installers (outputs to ./release/)
npm run dist:win
npm run dist:linux
```

---

## Documentation

- [Architecture Overview](./docs/architecture.md)
- [Performance Benchmarks](./docs/benchmarks.md)
- [Window Chrome & Compositor Notes](./docs/window-chrome.md)
- [Sprite Sheet Format & Reactions](./docs/sprite-format.md)
- [Changelog](./CHANGELOG.md)
- [Implementation Plan](./plan.md)
