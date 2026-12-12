# Yot

**A fast, GPU-accelerated, pixel-art terminal emulator for Windows and Linux** — featuring native ConPTY/`forkpty` shells, a Mac-style frameless window, Instant File Search, a live Theme Studio, Pixelerated mode, and customizable animated 2D anime companions.

---

![alt text](assets/images/image.png)

## Highlights

- **Native PTY + WebGL Rendering:** Connects directly to PowerShell (`pwsh`, `powershell.exe`), Command Prompt (`cmd.exe`), and WSL/WSL2 on Windows via ConPTY, and `bash`, `zsh`, `fish`, or any `/etc/shells` shell on Linux via `forkpty`, rendered with `@xterm/xterm` + `@xterm/addon-webgl` (`795.6 ms` cold startup to first PTY data, `120 fps` post-flood UI, `15.3 MB` incremental RAM per extra tab).
- **Mac-Style Frameless Chrome & Multi-Tab Workflow:** Top-left traffic-light controls, multi-tab management (`Ctrl+Shift+T`, `Ctrl+Shift+W`, `Ctrl+Tab`, `Ctrl+1..9`, `Ctrl+Shift+R` or double-click to rename, drag-to-reorder), and OS-tuned window chrome ([Window Chrome Notes](./docs/window-chrome.md)).
- **Instant File Search (`Ctrl+Shift+F`, `Ctrl+P`, or `/find`):** Background `worker_threads` indexer powered by `@vscode/ripgrep` and `fuzzysort` (`p50 = 2.51 ms`, `p95 = 8.45 ms` across 150k files) to `cd`, insert, copy, reveal, or open files without leaving your keyboard.
- **10 Built-In Themes + Pixelerated Mode & Falling Leaves:** _Hacker Green_, _Dark Black_, _Retro Amber_, _Tokyo Neon_, _Sakura Pixel_, _GameBoy Pocket_, _Nordic Frost_, _Pixelerated_ (pixel fonts, stepped borders, CRT scanlines, corner character), _GTA VI_, and _Anime Leaf_ (non-blocking falling leaf graphics overlay).
- **Customizable 2D Anime & Pixel Companions:** 6 built-in CC0 sprites (_Bit-Neko_, _Cyber-Chan_, _Retro-Bot_, _Lucia_, _Jason_, _Eren Yeager_), custom PNG sprite-sheet importer, corner anchor/scale/opacity controls, drag-to-reposition, and optional OSC 133 command reactions ([Sprite Format Guide](./docs/sprite-format.md)).
- **OS-Native Shortcuts (`Ctrl+K`) & `@alias` Commands:** Launch apps, folders, URLs, or shell commands via hotkeys, command palette, or prompt aliases (with Windows Start Menu and Linux `.desktop` discovery).
- **JSONC Configuration + Live Hot Reload:** Commented `config.jsonc` at `%APPDATA%\Yot\config.jsonc` (Windows) or `$XDG_CONFIG_HOME/yot/config.jsonc` (Linux), editable externally or through Settings (`Ctrl+,`), plus built-in GitHub Releases auto-update support.

---

## Installation

Download the latest installer for your operating system from the [GitHub Releases](https://github.com/coder-Rishi05/YOT/releases) page, or [build from source](#building-from-source) below.

### Windows 10 / 11 (`x64`)

1. Download **`Yot-Setup-<version>.exe`** (recommended) or the portable **`Yot-<version>-win.zip`** from [Releases](https://github.com/coder-Rishi05/YOT/releases).
2. Run the `.exe` installer:
   - Installs per-user by default (no administrator UAC prompt required).
   - Creates Start Menu and Desktop shortcuts.
   - Adds **"Open Yot Here"** to the Windows Explorer folder right-click context menu.
   - Registers `yot` on your user `PATH` so you can launch it from any terminal.
3. **SmartScreen Notice (Unsigned Builds):** If Windows SmartScreen displays _"Windows protected your PC"_, click **More info** → **Run anyway**.
4. Open a new terminal window and verify the CLI is available:
   ```powershell
   yot --version
   ```

### Linux (`x64` — Ubuntu, Debian, Fedora, Arch)

#### Option A: `.deb` Package (Ubuntu / Debian)

```bash
sudo apt install ./yot_<version>_amd64.deb
```

Installs `/usr/bin/yot`, desktop launcher entry (`StartupWMClass=Yot`), and multi-size application icons.

#### Option B: `AppImage` (Universal Linux)

```bash
chmod +x Yot-<version>.AppImage
./Yot-<version>.AppImage
```

> **Ubuntu 24.04+ AppArmor Note:** Newer Ubuntu releases restrict unprivileged user namespaces for standalone AppImages. If the AppImage fails to start due to sandboxing, either install the `.deb` package above or launch with:
>
> ```bash
> ./Yot-<version>.AppImage --no-sandbox
> ```

---

## Quick Start & CLI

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

### Essential Shortcuts

| Action                       | Shortcut                                       |
| :--------------------------- | :--------------------------------------------- |
| New Tab / Close Tab          | `Ctrl+Shift+T` / `Ctrl+Shift+W`                |
| Next / Previous Tab          | `Ctrl+Tab` / `Ctrl+Shift+Tab`                  |
| Jump to Tab 1–9 / Rename Tab | `Ctrl+1..9` / `Ctrl+Shift+R` (or double-click) |
| Copy / Paste                 | `Ctrl+Shift+C` / `Ctrl+Shift+V`                |
| Find in Terminal Scrollback  | `Ctrl+F`                                       |
| Instant File Search          | `Ctrl+Shift+F`, `Ctrl+P`, or `/find` in prompt |
| Shortcut & App Launcher      | `Ctrl+K`                                       |
| Settings                     | `Ctrl+,`                                       |

See [command.md](./command.md) for the complete list of CLI flags, prompt commands, mouse gestures, and customization controls.

---

## Building from Source

### Prerequisites

- **Node.js `24+`** and `npm`
- **Windows:** Visual Studio Build Tools with C++ workload (for native `node-pty` if prebuilds are unavailable)
- **Linux:** `build-essential`, `python3`, and Electron desktop libraries (`libgtk-3-0 libnotify4 libnss3 libxss1 libxtst6 xdg-utils libatspi2.0-0 libdrm2 libgbm1 libasound2t64`)

### Build & Package Commands

```bash
# 1. Clone and install dependencies
git clone https://github.com/coder-Rishi05/YOT.git
cd YOT
npm ci

# 2. Run in development mode
npm run dev

# 3. Run checks, tests, and benchmarks
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
npm run bench:search
npm run bench:pty

# 4. Build OS installers (artifacts written to ./release/)
npm run dist:win     # Windows NSIS .exe + portable .zip
npm run dist:linux   # Linux AppImage + .deb
```

---

## Documentation

- [Commands, Shortcuts & Features Reference](./command.md)
- [Architecture Overview](./docs/architecture.md)
- [Performance Benchmarks](./docs/benchmarks.md)
- [Window Chrome & Compositor Notes](./docs/window-chrome.md)
- [Sprite Sheet Format & Reactions](./docs/sprite-format.md)
- [Test & Crash Audit Report](./crash.md)
- [Changelog](./CHANGELOG.md)
