# Yot Sprite Sheet Format & Custom Companions

Yot renders animated 2D pixel-art companions on an HTML5 `<canvas>` with `imageSmoothingEnabled = false` and integer scaling (`1x`–`4x`) so pixel art stays razor-sharp at every DPI.

---

## 1. Directory Layout

Each sprite pack lives in its own folder containing a `manifest.json` and a `sheet.png`:

- **Built-in sprites:** `assets/sprites/<id>/` (`bit-neko`, `cyber-chan`, `retro-bot`, `lucia`, `jason`, `eren-yeager` — original CC0-1.0 pixel art)
- **User-imported sprites:**
  - **Windows:** `%APPDATA%\Yot\sprites\<id>\`
  - **Linux:** `$XDG_CONFIG_HOME/yot/sprites/<id>/` (`~/.config/yot/sprites/<id>/`)

---

## 2. `manifest.json` Schema

Validated by `SpriteManifestSchema` in `src/shared/sprites.ts`:

```json
{
  "id": "bit-neko",
  "name": "Bit-Neko",
  "author": "Yot Original",
  "license": "CC0-1.0",
  "frameWidth": 32,
  "frameHeight": 32,
  "fps": 8,
  "animations": {
    "idle": { "row": 0, "frames": 4, "fps": 6, "loop": true },
    "typing": { "row": 1, "frames": 4, "fps": 10, "loop": true },
    "success": { "row": 2, "frames": 4, "fps": 10, "loop": false },
    "error": { "row": 3, "frames": 4, "fps": 10, "loop": false }
  }
}
```

### Field Reference

| Field                | Type     | Constraints              | Description                                                                       |
| :------------------- | :------- | :----------------------- | :-------------------------------------------------------------------------------- |
| `id`                 | `string` | Non-empty                | Unique pack identifier (referenced by `companion.characterId` in `config.jsonc`). |
| `name`               | `string` | Non-empty                | Display name shown in Settings and companion caption.                             |
| `author`             | `string` | Default `"Yot Original"` | Creator attribution.                                                              |
| `license`            | `string` | Default `"CC0-1.0"`      | License identifier.                                                               |
| `frameWidth`         | `number` | Integer `8..256`         | Width of each sprite cell in pixels.                                              |
| `frameHeight`        | `number` | Integer `8..256`         | Height of each sprite cell in pixels.                                             |
| `fps`                | `number` | `1..30` (default `8`)    | Default playback rate when an animation omits its own `fps`.                      |
| `animations.idle`    | `object` | **Required**             | Default looping animation (`row`, `frames`, optional `fps`, `loop`).              |
| `animations.typing`  | `object` | Optional                 | Triggered briefly while typing into the terminal.                                 |
| `animations.success` | `object` | Optional                 | Triggered on OSC `133;D;0` or clean shell exit (`0`).                             |
| `animations.error`   | `object` | Optional                 | Triggered on non-zero OSC `133;D;<code>` or non-zero shell exit.                  |

---

## 3. Sprite Sheet Grid (`sheet.png`)

- Format: **RGBA PNG** with transparent background.
- Each row corresponds to an animation (`row: 0` is the top row), and frames advance left-to-right from column `0` to `frames - 1`.
- Built-in packs use a `128×128` sheet (`4 columns × 4 rows` of `32×32` frames).

---

## 4. Importing a Custom Sprite Sheet in Settings

1. Open **Settings** (`Ctrl+,`) → **Companion**.
2. Choose **Import PNG Sprite Sheet**, select your `.png` file, and enter a **Name**, **Columns**, **Rows**, and **FPS**.
3. Preview the animated sprite, then click **Save Sprite**. Yot stores `sheet.png` and `manifest.json` under `<configDir>/sprites/custom-<slug>/` and activates it immediately.

---

## 5. Command Exit-Code Reactions (Optional Shell Hook)

To react to individual command successes/errors (not just shell exit), enable **React to Commands** in **Settings → Companion** and add your shell's OSC 133;D prompt snippet (copyable right inside Settings):

- **PowerShell:** emits `` `e]133;D;$code`a `` from `prompt`
- **Bash:** `PROMPT_COMMAND='printf "\e]133;D;%d\a" "$?"'`
- **Zsh:** `precmd() { printf '\e]133;D;%d\a' "$?"; }`
- **Fish:** `function __yot_osc133 --on-event fish_postexec; printf '\e]133;D;%d\a' $status; end`
