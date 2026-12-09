# Yot

> **A fast, GPU-accelerated, pixel-art terminal emulator for Windows and Linux — featuring animated 2D anime companions, a Mac-style frameless window, a live Theme Studio, and Instant File Search.**

> **Project Status:** **Planning Phase** — Architecture and phased roadmap are defined in [plan.md](./plan.md). Implementation will proceed strictly one phase at a time upon approval.

---

## What Is Yot?

**Yot** is a desktop **terminal emulator** (plus a `yot` CLI launcher) built specifically for **Windows 10/11** and **Linux (X11 & Wayland)**.

It does **not** replace or reimplement your shell. Instead, it connects to your real OS shells through a native pseudo-terminal (**PTY** via ConPTY on Windows and `forkpty` on Linux) so every CLI and TUI tool—`git`, `vim`, `neovim`, `htop`, `btop`, `ssh`, `docker`, ANSI 24-bit colors, `Ctrl+C`, and live window resizing—works reliably while giving you a far richer visual and productivity experience than default terminals.

### Supported Platforms & Shells

- **Windows (10 / 11):** PowerShell (`pwsh` / `powershell.exe`), Command Prompt (`cmd.exe`), and **WSL / WSL2** (`wsl.exe`) via ConPTY.
- **Linux (X11 & Wayland):** `bash`, `zsh`, `fish`, and any POSIX shell listed in `/etc/shells`.
- _(macOS is intentionally not targeted.)_

---

## What Makes Yot Unique & Special

Most terminals look identical and only render text. Yot combines full PTY accuracy with signature features built specifically for customization and speed:

### 1. Mac-Style Frameless Window on Windows & Linux

- Clean frameless window with rounded corners, top-left **traffic-light controls** (Close, Minimize, Maximize), drag-to-move title bar, and double-click to maximize.
- Tuned separately for **Windows 11**, **Linux X11**, and **Linux Wayland** (Ozone) so window snapping, edge resizing, and shadows feel native on both OSes.

### 2. Animated 2D Anime Companion Sprites (With Reactions & Custom Imports)

- Pick an animated 2D pixel-art character that hangs out in the corner of your terminal.
- Plays smooth **idle animations** and optional **command-state reactions** (celebrating on exit code `0`, reacting on errors).
- Includes a **Custom Sprite-Sheet Importer** so you can import your own PNG sprite sheets (`cols × rows` or frame dimensions) right from Settings.
- _(Only original or properly licensed CC0/MIT art is bundled—zero copyrighted assets.)_

### 3. Retro Pixel-Art Aesthetic & Optional CRT Mode

- Built-in pixel fonts (`VT323`, `Press Start 2P`, `Silkscreen`) alongside crisp coding fonts (`JetBrains Mono`).
- Toggleable **Pixel Mode** UI borders and a non-blocking **CRT Scanline & Vignette Overlay** (`pointer-events: none` so mouse text selection is never interrupted).

### 4. Instant Blazing-Fast File Search (`Ctrl+Shift+F`)

- Need a file path right now without leaving your terminal? Yot indexes your workspaces and configured drives in a background worker powered by native **ripgrep (`rg --files`)** + **fuzzy ranking** to surface **exact absolute file paths in under 30ms**.
- From any search result, press a key to:
  - **Jump (`cd`)** straight into that file's directory in your active shell
  - **Insert** the exact path into your current command prompt
  - **Copy** the exact path to clipboard
  - **Reveal** in Windows Explorer / Linux File Manager or **Open** with default app

### 5. 7+ Built-In Themes & Live Theme Studio

- Ships with **Hacker Green**, **Dark Black**, **Retro Amber**, **Tokyo Neon**, **Sakura Pixel**, **GameBoy Pocket**, and **Nordic Frost**.
- Customize every ANSI color, font family/size, window opacity/blur, and cursor style (`block` / `underline` / `bar`) with live preview.

### 6. Custom OS-Native Shortcuts & App Launcher (`Ctrl+K`)

- Bind keyboard shortcuts or quick aliases to open **apps, folders, URLs, or custom commands**.
- Uses native OS launching under the hood:
  - **Windows:** `ShellExecute` / `cmd start` / Explorer
  - **Linux:** `xdg-open` + automatic `.desktop` application discovery (`/usr/share/applications` & `~/.local/share/applications`)

### 7. Human-Readable Config + Instant Hot Reload + Full Settings UI

- Every preference lives in a commented, human-editable `config.jsonc` at each OS's standard location:
  - **Windows:** `%APPDATA%\Yot\config.jsonc`
  - **Linux:** `$XDG_CONFIG_HOME/yot/config.jsonc` (`~/.config/yot/config.jsonc`)
- Edit the file in your favorite editor and watch changes apply live—or use the built-in Settings screen (`Ctrl+,`).

---

## Planned CLI Usage

Once packaged, Yot will also register a `yot` CLI command so you can launch it directly from any existing terminal:

```bash
# Open a new Yot window in the current directory
yot .

# Open Yot in a specific project folder
yot /path/to/project

# Open directly into Instant File Search
yot --search
```

---

## Tech Stack (Planned)

- **Runtime & UI:** TypeScript, Electron, React, Zustand, Vite (`electron-vite`)
- **Terminal & PTY:** `@xterm/xterm` (with `@xterm/addon-webgl`, `fit`, `search`, `web-links`, `unicode11`) + `node-pty`
- **Fast Search:** `@vscode/ripgrep` + `fuzzysort` in a Node Worker Thread
- **Config & Validation:** `zod`, `jsonc-parser`, `chokidar`
- **Testing & Packaging:** `vitest`, `@playwright/test`, `electron-builder` (NSIS `.exe`, Linux `AppImage` & `.deb`), `electron-updater`

---

## Roadmap

See [plan.md](./plan.md) for the complete architectural blueprint, verified dependency versions, config schema, benchmarks, and the 11-phase roadmap (Phase 0 through Phase 10).
