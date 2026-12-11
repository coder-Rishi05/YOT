import { useState } from 'react';
import { Check, RotateCcw, Save, Trash2, X } from 'lucide-react';
import {
  BUILTIN_THEMES,
  getBuiltinThemeById,
  type CursorStyle,
  type ThemeDefinition,
  type ThemeOverridePatch,
  type ThemeTerminalPalette,
} from '@shared/themes';
import { useConfigStore } from '../store/config-store';
import { getAllThemes } from '../store/theme-store';

export interface ThemeEditorDrawerProps {
  open: boolean;
  resolvedTheme: ThemeDefinition;
  onClose: () => void;
}

const FONT_CHOICES = [
  { label: 'JetBrains Mono', value: '"JetBrains Mono", "Cascadia Mono", Consolas, monospace' },
  { label: 'VT323 (Retro CRT)', value: '"VT323", "JetBrains Mono", monospace' },
  { label: 'Silkscreen (Pixel UI)', value: '"Silkscreen", "JetBrains Mono", monospace' },
  { label: 'Press Start 2P (8-Bit)', value: '"Press Start 2P", "JetBrains Mono", monospace' },
  { label: 'Cascadia Mono', value: '"Cascadia Mono", Consolas, monospace' },
  { label: 'Consolas', value: 'Consolas, "Courier New", monospace' },
  { label: 'System Monospace', value: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' },
];

const ANSI_KEYS: Array<{ key: keyof ThemeTerminalPalette; label: string }> = [
  { key: 'black', label: 'Black' },
  { key: 'red', label: 'Red' },
  { key: 'green', label: 'Green' },
  { key: 'yellow', label: 'Yellow' },
  { key: 'blue', label: 'Blue' },
  { key: 'magenta', label: 'Magenta' },
  { key: 'cyan', label: 'Cyan' },
  { key: 'white', label: 'White' },
  { key: 'brightBlack', label: 'Br. Black' },
  { key: 'brightRed', label: 'Br. Red' },
  { key: 'brightGreen', label: 'Br. Green' },
  { key: 'brightYellow', label: 'Br. Yellow' },
  { key: 'brightBlue', label: 'Br. Blue' },
  { key: 'brightMagenta', label: 'Br. Magenta' },
  { key: 'brightCyan', label: 'Br. Cyan' },
  { key: 'brightWhite', label: 'Br. White' },
];

function toHexColor(value: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000';
}

function slugifyThemeName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'custom-theme';
}

export function ThemeEditorDrawer({ open, resolvedTheme, onClose }: ThemeEditorDrawerProps) {
  const config = useConfigStore((s) => s.config);
  const updateConfig = useConfigStore((s) => s.updateConfig);

  const [customName, setCustomName] = useState('');
  const [ansiExpanded, setAnsiExpanded] = useState(false);

  if (!open) return null;

  const customThemes = config.appearance.customThemes as ThemeDefinition[];
  const allThemes = getAllThemes(customThemes);
  const activeThemeId = config.appearance.theme;
  const hasColorOverrides =
    Object.keys(config.appearance.customOverrides.ui ?? {}).length > 0 ||
    Object.keys(config.appearance.customOverrides.terminal ?? {}).length > 0;

  const selectTheme = (themeId: string) => {
    const target =
      customThemes.find((t) => t.id === themeId) ??
      getBuiltinThemeById(themeId) ??
      BUILTIN_THEMES[0];
    void updateConfig((prev) => ({
      ...prev,
      window: {
        ...prev.window,
        opacity: target.opacity,
        blur: target.blur,
      },
      appearance: {
        ...prev.appearance,
        theme: themeId,
        fontFamily: target.fontFamily,
        fontSize: target.fontSize,
        lineHeight: target.lineHeight,
        cursorStyle: target.cursorStyle,
        cursorBlink: target.cursorBlink,
        customOverrides: {},
      },
    }));
  };

  const patchColorOverrides = (patch: ThemeOverridePatch) => {
    void updateConfig((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        customOverrides: {
          ...prev.appearance.customOverrides,
          ui: patch.ui
            ? { ...prev.appearance.customOverrides.ui, ...patch.ui }
            : prev.appearance.customOverrides.ui,
          terminal: patch.terminal
            ? { ...prev.appearance.customOverrides.terminal, ...patch.terminal }
            : prev.appearance.customOverrides.terminal,
        },
      },
    }));
  };

  const handleSaveCustomTheme = () => {
    const trimmed = customName.trim();
    if (!trimmed) return;

    const baseSlug = `custom-${slugifyThemeName(trimmed)}`;
    let id = baseSlug;
    let counter = 2;
    while (BUILTIN_THEMES.some((t) => t.id === id) || customThemes.some((t) => t.id === id)) {
      id = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const saved: ThemeDefinition = {
      ...resolvedTheme,
      id,
      name: trimmed,
    };

    void updateConfig((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        theme: saved.id,
        customThemes: [...prev.appearance.customThemes, saved],
        customOverrides: {},
      },
    }));
    setCustomName('');
  };

  const handleDeleteCustomTheme = (themeId: string) => {
    void updateConfig((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        theme: prev.appearance.theme === themeId ? BUILTIN_THEMES[0].id : prev.appearance.theme,
        customThemes: prev.appearance.customThemes.filter((t) => t.id !== themeId),
        customOverrides: prev.appearance.theme === themeId ? {} : prev.appearance.customOverrides,
      },
    }));
  };

  return (
    <aside className="theme-drawer" data-testid="theme-editor-drawer" aria-label="Theme Editor">
      <div className="theme-drawer-header">
        <div>
          <h2>Theme Studio</h2>
          <p className="theme-drawer-subtitle">Saved automatically to config.jsonc</p>
        </div>
        <button
          type="button"
          className="drawer-icon-btn"
          data-testid="btn-close-themes"
          aria-label="Close Theme Studio"
          onClick={onClose}
        >
          <X size={15} />
        </button>
      </div>

      <div className="theme-drawer-body">
        <section className="theme-section">
          <h3>Presets ({allThemes.length})</h3>
          <div className="theme-preset-grid" data-testid="theme-preset-grid">
            {allThemes.map((preset) => {
              const selected = preset.id === activeThemeId;
              const isCustom = !BUILTIN_THEMES.some((b) => b.id === preset.id);
              return (
                <div
                  key={preset.id}
                  className={`theme-preset-card ${selected ? 'is-selected' : ''}`}
                  data-testid={`theme-preset-${preset.id}`}
                >
                  <button
                    type="button"
                    className="theme-preset-select"
                    onClick={() => selectTheme(preset.id)}
                  >
                    <div className="theme-swatches" aria-hidden="true">
                      <span style={{ background: preset.terminal.background }} />
                      <span style={{ background: preset.ui.accent }} />
                      <span style={{ background: preset.terminal.green }} />
                      <span style={{ background: preset.terminal.foreground }} />
                    </div>
                    <span className="theme-preset-name">{preset.name}</span>
                    {selected && <Check size={13} className="theme-check-icon" />}
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      className="theme-delete-btn"
                      title={`Delete ${preset.name}`}
                      aria-label={`Delete ${preset.name}`}
                      onClick={() => handleDeleteCustomTheme(preset.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section className="theme-section">
          <div className="theme-section-row">
            <h3>Typography &amp; Cursor</h3>
            {hasColorOverrides && (
              <button
                type="button"
                className="drawer-link-btn"
                data-testid="btn-reset-theme"
                onClick={() => selectTheme(activeThemeId)}
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            )}
          </div>

          <label className="theme-field">
            <span>Font Family</span>
            <select
              aria-label="Font Family"
              value={resolvedTheme.fontFamily}
              onChange={(e) =>
                void updateConfig((prev) => ({
                  ...prev,
                  appearance: { ...prev.appearance, fontFamily: e.target.value },
                }))
              }
            >
              {FONT_CHOICES.map((f) => (
                <option key={f.label} value={f.value}>
                  {f.label}
                </option>
              ))}
              {!FONT_CHOICES.some((f) => f.value === resolvedTheme.fontFamily) && (
                <option value={resolvedTheme.fontFamily}>Custom</option>
              )}
            </select>
          </label>

          <label className="theme-field">
            <span>Font Size ({resolvedTheme.fontSize}px)</span>
            <input
              type="range"
              aria-label="Font Size"
              data-testid="input-font-size"
              min={10}
              max={24}
              step={1}
              value={resolvedTheme.fontSize}
              onChange={(e) =>
                void updateConfig((prev) => ({
                  ...prev,
                  appearance: { ...prev.appearance, fontSize: Number(e.target.value) },
                }))
              }
            />
          </label>

          <label className="theme-field">
            <span>Line Height ({resolvedTheme.lineHeight.toFixed(2)})</span>
            <input
              type="range"
              aria-label="Line Height"
              min={1.0}
              max={1.6}
              step={0.02}
              value={resolvedTheme.lineHeight}
              onChange={(e) =>
                void updateConfig((prev) => ({
                  ...prev,
                  appearance: { ...prev.appearance, lineHeight: Number(e.target.value) },
                }))
              }
            />
          </label>

          <div className="theme-field">
            <span>Cursor Style</span>
            <div className="segmented-control" role="group" aria-label="Cursor Style">
              {(['block', 'underline', 'bar'] as CursorStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  data-testid={`cursor-style-${style}`}
                  className={resolvedTheme.cursorStyle === style ? 'is-active' : ''}
                  onClick={() =>
                    void updateConfig((prev) => ({
                      ...prev,
                      appearance: { ...prev.appearance, cursorStyle: style },
                    }))
                  }
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <label className="theme-checkbox">
            <input
              type="checkbox"
              checked={resolvedTheme.cursorBlink}
              onChange={(e) =>
                void updateConfig((prev) => ({
                  ...prev,
                  appearance: { ...prev.appearance, cursorBlink: e.target.checked },
                }))
              }
            />
            <span>Blinking cursor</span>
          </label>
        </section>

        <section className="theme-section">
          <h3>Window Opacity &amp; Blur</h3>
          <label className="theme-field">
            <span>Opacity ({Math.round(resolvedTheme.opacity * 100)}%)</span>
            <input
              type="range"
              aria-label="Window Opacity"
              data-testid="input-opacity"
              min={0.4}
              max={1.0}
              step={0.02}
              value={resolvedTheme.opacity}
              onChange={(e) =>
                void updateConfig((prev) => ({
                  ...prev,
                  window: { ...prev.window, opacity: Number(e.target.value) },
                }))
              }
            />
          </label>
          <label className="theme-checkbox">
            <input
              type="checkbox"
              checked={resolvedTheme.blur}
              onChange={(e) =>
                void updateConfig((prev) => ({
                  ...prev,
                  window: { ...prev.window, blur: e.target.checked },
                }))
              }
            />
            <span>OS Acrylic / Blur when translucent</span>
          </label>
        </section>

        <section className="theme-section">
          <h3>Core Colors</h3>
          <div className="color-grid">
            <label className="color-chip">
              <input
                type="color"
                aria-label="Terminal Background"
                value={toHexColor(resolvedTheme.terminal.background)}
                onChange={(e) =>
                  patchColorOverrides({
                    terminal: { background: e.target.value },
                    ui: { bg: e.target.value },
                  })
                }
              />
              <span>Background</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                aria-label="Terminal Foreground"
                value={toHexColor(resolvedTheme.terminal.foreground)}
                onChange={(e) =>
                  patchColorOverrides({
                    terminal: { foreground: e.target.value },
                  })
                }
              />
              <span>Foreground</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                aria-label="Cursor Color"
                value={toHexColor(resolvedTheme.terminal.cursor)}
                onChange={(e) =>
                  patchColorOverrides({
                    terminal: { cursor: e.target.value },
                  })
                }
              />
              <span>Cursor</span>
            </label>
            <label className="color-chip">
              <input
                type="color"
                aria-label="UI Accent"
                value={toHexColor(resolvedTheme.ui.accent)}
                onChange={(e) =>
                  patchColorOverrides({
                    ui: { accent: e.target.value },
                  })
                }
              />
              <span>Accent</span>
            </label>
          </div>

          <button
            type="button"
            className="ansi-toggle-btn"
            onClick={() => setAnsiExpanded((v) => !v)}
          >
            {ansiExpanded ? 'Hide 16 ANSI Colors' : 'Edit 16 ANSI Colors'}
          </button>

          {ansiExpanded && (
            <div className="color-grid ansi-grid">
              {ANSI_KEYS.map(({ key, label }) => (
                <label key={key} className="color-chip">
                  <input
                    type="color"
                    aria-label={label}
                    value={toHexColor(resolvedTheme.terminal[key])}
                    onChange={(e) =>
                      patchColorOverrides({
                        terminal: { [key]: e.target.value },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="theme-section">
          <h3>Save as Custom Theme</h3>
          <form
            className="save-theme-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveCustomTheme();
            }}
          >
            <input
              type="text"
              placeholder="My Retro Theme..."
              aria-label="Custom theme name"
              data-testid="input-custom-theme-name"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            <button type="submit" data-testid="btn-save-custom-theme" disabled={!customName.trim()}>
              <Save size={13} />
              <span>Save</span>
            </button>
          </form>
        </section>
      </div>
    </aside>
  );
}
