# Yot Commands, Shortcuts & Special Features Reference

Complete reference for every CLI command, terminal prompt command, keyboard shortcut, mouse gesture, and special mode built into **Yot**.

---

## 1. CLI Commands (`yot`)

Run from PowerShell, Command Prompt, Bash, Zsh, or any terminal after installing Yot (or via `Yot.exe` / `yot` binary):

| Command                    | Description                                                                                        |
| :------------------------- | :------------------------------------------------------------------------------------------------- |
| `yot`                      | Launch Yot in the default home directory.                                                          |
| `yot .`                    | Open Yot with the initial shell started in the current working directory.                          |
| `yot <dir>`                | Open Yot with the initial shell started in `<dir>` (or the parent directory if given a file path). |
| `yot --search` / `yot -s`  | Launch Yot and open **Instant File Search** automatically.                                         |
| `yot <dir> --search`       | Open Yot in `<dir>` with **Instant File Search** open.                                             |
| `yot --help` / `yot -h`    | Print CLI usage help and exit.                                                                     |
| `yot --version` / `yot -v` | Print Yot version and exit.                                                                        |

> **Windows Explorer Integration:** Installing with `Yot Setup` also adds **"Open Yot Here"** to folder and folder-background right-click context menus.

---

## 2. Special Terminal Prompt Commands

Typed directly at your shell prompt inside Yot (intercepted before reaching the shell and cleanly erased from the prompt):

| Prompt Input    | Action                                                                                                                                 |
| :-------------- | :------------------------------------------------------------------------------------------------------------------------------------- |
| `/find`         | Open **Instant File Search** modal.                                                                                                    |
| `/find <query>` | Open **Instant File Search** pre-filled with `<query>` (e.g., `/find package.json`).                                                   |
| `@<alias>`      | Trigger any user-defined shortcut whose **Alias** matches (e.g., `@proj`, `@docs`). Configured in **Settings (`Ctrl+,`) → Shortcuts**. |

---

## 3. Global Keyboard Shortcuts

| Shortcut                   | Action                                                                                             |
| :------------------------- | :------------------------------------------------------------------------------------------------- |
| `Ctrl+Shift+T`             | Open a new terminal tab (using default shell).                                                     |
| `Ctrl+Shift+W`             | Close the active tab (closes the window when closing the last tab).                                |
| `Ctrl+Tab`                 | Switch to the next tab.                                                                            |
| `Ctrl+Shift+Tab`           | Switch to the previous tab.                                                                        |
| `Ctrl+1` – `Ctrl+9`        | Jump directly to tab 1–8 (`Ctrl+9` jumps to the 9th or last tab when 9+ tabs are open).            |
| `Ctrl+Shift+R`             | Rename the active tab inline (`Enter` saves, `Escape` cancels).                                    |
| `Ctrl+Shift+C`             | Copy selected terminal text to clipboard.                                                          |
| `Ctrl+Shift+V`             | Paste clipboard text into the active terminal.                                                     |
| `Ctrl+F`                   | Open **Find in Terminal** scrollback search bar.                                                   |
| `Ctrl+Shift+F` or `Ctrl+P` | Open **Instant File Search** modal.                                                                |
| `Ctrl+K`                   | Open **Shortcut & App Launcher Palette**.                                                          |
| `Ctrl+,`                   | Open **Settings** modal (`Escape` closes).                                                         |
| _Custom Keybinding_        | Any user shortcut bound in **Settings → Shortcuts** (e.g. `Ctrl+Alt+P`) fires globally inside Yot. |

---

## 4. In-Modal Navigation & Actions

### Instant File Search (`Ctrl+Shift+F` / `Ctrl+P` / `/find`)

- **Scoped Directory Query:** Prefix your search with `<folder>> <query>` (e.g., `D:\Projects> button` or `~> config`) to scan and search only inside that folder on demand.
- **`ArrowUp` / `ArrowDown`:** Move selection through ranked results.
- **`Tab` / `Shift+Tab`:** Cycle the active action mode:
  1. `CD Folder` — runs `cd "<dir>"` in the active terminal tab.
  2. `Copy Path` — copies the exact OS file path to clipboard.
  3. `Insert Path` — inserts the quoted file path at the active shell prompt.
  4. `Reveal` — highlights the file in Windows Explorer or Linux File Manager.
  5. `Open File` — opens the file with the OS default application.
- **`Enter`:** Execute the selected action on the highlighted result.
- **`Ctrl+C`:** Copy the highlighted result's exact path immediately.
- **Rebuild Button (`↻`):** Re-index configured search roots via `@vscode/ripgrep`.
- **`Escape`:** Close modal and return focus to the active terminal.

### Find in Terminal (`Ctrl+F`)

- **`Enter` / `↓`:** Find next match in terminal scrollback (up to `100,000` lines).
- **`Shift+Enter` / `↑`:** Find previous match.
- **`Aa` button:** Toggle case-sensitive matching.
- **`Escape`:** Close search bar and clear highlights.

### Shortcut & App Launcher Palette (`Ctrl+K`)

- Type to filter both **saved custom shortcuts** (`app`, `folder`, `url`, `command`) and **auto-discovered OS apps** (Windows Start Menu `.lnk` shortcuts / Linux `.desktop` entries).
- **`ArrowUp` / `ArrowDown` + `Enter`:** Launch the highlighted shortcut, open folder/URL, or run command in the active terminal tab.
- **`Escape`:** Close palette.

---

## 5. Mouse & Window Interactions

- **Traffic Lights (Top-Left):** Close, Minimize, and Maximize/Restore buttons (Mac-style frameless chrome on Windows & Linux).
- **Double-Click Titlebar Drag Area:** Toggle window Maximize / Restore.
- **Double-Click Tab:** Start inline tab rename.
- **Middle-Click Tab:** Close that tab immediately.
- **Drag & Drop Tabs:** Reorder tabs in the tab bar.
- **Shell Dropdown (`⌄` next to `+`):** Open a new tab with a specific shell (`PowerShell 7`, `Windows PowerShell`, `Command Prompt`, `WSL`, `bash`, `zsh`, `fish`, etc.).
- **Right-Click Terminal Viewport:** Copies selected text if a selection exists; otherwise pastes from clipboard.
- **Clickable Links:** `Ctrl+Click` / click URLs in terminal output opens them safely in your default browser.
- **Drag Corner Character:** Grab and drag the animated 2D companion anywhere inside the terminal viewport; hover to reveal its quick **Hide** button.

---

## 6. Special Visual Modes, Themes & Character Features

### Built-In Themes & Theme Studio (`Themes` button)

- **10 Built-in Presets:** _Hacker Green_, _Dark Black_, _Retro Amber_, _Tokyo Neon_, _Sakura Pixel_, _GameBoy Pocket_, _Nordic Frost_, _Pixelerated_, _GTA VI_, and _Anime Leaf_.
- **Pixelerated Mode (Gamepad icon in Titlebar or `Pixelerated` theme):** Switches in one click to:
  - **Pixelated Fonts:** `VT323` (`18px`) in the terminal + `Silkscreen` in UI headers/tabs/companion captions.
  - **Pixelated Graphics:** Stepped 0px borders, 2px terminal bezel, square 8-bit traffic lights, pixel scrollbars, and CRT scanlines + vignette (`pointer-events: none` so mouse selection is never blocked).
  - **Corner Character:** Ensures the animated 2D pixel character is active in the terminal corner.
- **Anime Leaf Theme (`Anime Leaf` or Settings → Falling Leaves Overlay):** Renders drifting anime sakura & autumn leaves across the terminal (`pointer-events: none`, paused when hidden) and pairs with `Eren Yeager`.
- **GTA VI Theme (`GTA VI`):** Vice City neon dusk palette paired with `Lucia` (and `Jason` selectable in Companion settings).
- **Live Theme Studio:** Customize UI/ANSI colors, font family (`JetBrains Mono`, `VT323`, `Silkscreen`, `Press Start 2P`, `Cascadia Mono`, `Consolas`), font size, line height, cursor style (`block` / `underline` / `bar`), window opacity, OS blur/acrylic, and save custom themes.

### Anime Companion & Custom Sprite Importer (`Settings → Anime Companion`)

- **Built-in CC0 Characters:** `Bit-Neko`, `Cyber-Chan`, `Retro-Bot`, `Lucia`, `Jason`, and `Eren Yeager`.
- **Custom PNG Sprite Importer:** Import any PNG sprite sheet by specifying columns, rows, and FPS (`docs/sprite-format.md`).
- **Customization Controls:** Enable/disable, corner position (`Bottom Right`, `Bottom Left`, `Top Right`), integer pixel scale (`1x`–`4x`), opacity (`10%`–`100%`), and animation previews (`idle`, `typing`, `success`, `error`).
- **Shell Command Exit Reactions (OSC 133;D):** Copy the built-in shell snippet for PowerShell, Bash, Zsh, or Fish inside **Settings → Anime Companion** so exit code `0` triggers `success` and non-zero triggers `error`.

---

## 7. Configuration & Hot Reload

- **Config File Locations:**
  - **Windows:** `%APPDATA%\Yot\config.jsonc`
  - **Linux:** `$XDG_CONFIG_HOME/yot/config.jsonc` (`~/.config/yot/config.jsonc`)
- **Live Hot Reload:** Editing `config.jsonc` externally applies changes immediately without restarting running shells; syntax/schema errors preserve the last valid config and show a non-blocking toast with a **Fix File** button.
- **Auto-Updates:** Toggleable in **Settings → General & Shells → Check for Updates**, with a manual **Check Now** button powered by `electron-updater` against GitHub Releases.
