import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Palette,
  Play,
  Plus,
  Settings as SettingsIcon,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ShortcutConfig } from '@shared/config-schema';
import type { InstalledAppEntry, ShellProfile, UpdateStatusPayload } from '@shared/ipc';
import { getShellIntegrationSnippet } from '@shared/shell-reactions';
import type { LoadedSpritePack, SpriteAnimationName } from '@shared/sprites';
import { BUILTIN_THEMES, type CursorStyle } from '@shared/themes';
import { useConfigStore, type SettingsTab } from '../store/config-store';
import { applyThemePresetToConfig, getAllThemes } from '../store/theme-store';
import { formatKeyEventCombo } from '../utils/shortcuts';
import { SpritePreviewCanvas } from './SpritePreviewCanvas';

export interface SettingsModalProps {
  open: boolean;
  shells: ShellProfile[];
  sprites: LoadedSpritePack[];
  onClose: () => void;
  onOpenThemeStudio: () => void;
  onRunShortcut: (shortcut: ShortcutConfig) => void;
  onSpritesChanged: () => void;
  onPreviewReaction: (reaction: SpriteAnimationName) => void;
}

export function SettingsModal({
  open,
  shells,
  sprites,
  onClose,
  onOpenThemeStudio,
  onRunShortcut,
  onSpritesChanged,
  onPreviewReaction,
}: SettingsModalProps) {
  const config = useConfigStore((s) => s.config);
  const configPath = useConfigStore((s) => s.configPath);
  const activeSection = useConfigStore((s) => s.settingsTab);
  const setActiveSection = useConfigStore((s) => s.setSettingsTab);
  const updateConfig = useConfigStore((s) => s.updateConfig);

  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<ShortcutConfig['kind']>('app');
  const [target, setTarget] = useState('');
  const [keybinding, setKeybinding] = useState('');
  const [alias, setAlias] = useState('');
  const [recordingKey, setRecordingKey] = useState(false);
  const [installedApps, setInstalledApps] = useState<InstalledAppEntry[]>([]);
  const [spriteName, setSpriteName] = useState('');
  const [spriteCols, setSpriteCols] = useState(4);
  const [spriteRows, setSpriteRows] = useState(4);
  const [spriteFps, setSpriteFps] = useState(8);
  const [spriteDataUrl, setSpriteDataUrl] = useState('');
  const [spriteImgSize, setSpriteImgSize] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [spriteError, setSpriteError] = useState<string | null>(null);
  const [copiedHook, setCopiedHook] = useState(false);
  const [updateCheckStatus, setUpdateCheckStatus] = useState<UpdateStatusPayload | null>(null);

  useEffect(() => {
    if (!open || activeSection !== 'shortcuts' || installedApps.length > 0) return;
    void window.yot.listInstalledApps().then((apps) => {
      setInstalledApps(apps);
    });
  }, [open, activeSection, installedApps.length]);

  if (!open) return null;

  const allThemes = getAllThemes(config.appearance.customThemes);

  const handleAddShortcut = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanLabel = label.trim();
    const cleanTarget = target.trim();
    if (!cleanLabel || !cleanTarget) return;

    const idBase = cleanLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const id = `${idBase || 'shortcut'}-${Date.now().toString(36)}`;

    const newShortcut: ShortcutConfig = {
      id,
      label: cleanLabel,
      kind,
      target: cleanTarget,
      ...(keybinding.trim() ? { keybinding: keybinding.trim() } : {}),
      ...(alias.trim() ? { alias: alias.trim() } : {}),
    };

    void updateConfig((prev) => ({
      ...prev,
      shortcuts: [...prev.shortcuts, newShortcut],
    }));

    setLabel('');
    setTarget('');
    setKeybinding('');
    setAlias('');
  };

  const handleDeleteShortcut = (id: string) => {
    void updateConfig((prev) => ({
      ...prev,
      shortcuts: prev.shortcuts.filter((s) => s.id !== id),
    }));
  };

  return (
    <div
      className="modal-backdrop"
      data-testid="settings-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="settings-modal"
        data-testid="settings-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Yot Settings"
      >
        <header className="settings-header">
          <div className="settings-title-group">
            <SettingsIcon size={16} />
            <h2>Settings</h2>
          </div>
          <div className="settings-header-actions">
            <button
              type="button"
              className="topbar-btn"
              data-testid="btn-open-config-file"
              onClick={() => void window.yot.openConfigFile()}
            >
              <ExternalLink size={13} />
              <span>Open Config File</span>
            </button>
            <button
              type="button"
              className="drawer-icon-btn"
              data-testid="btn-close-settings"
              aria-label="Close Settings"
              onClick={onClose}
            >
              <X size={15} />
            </button>
          </div>
        </header>

        <div className="settings-body">
          <nav className="settings-nav" aria-label="Settings sections">
            {(
              [
                ['general', 'General & Shells'],
                ['appearance', 'Appearance & Fonts'],
                ['shortcuts', 'Shortcuts'],
                ['search', 'Instant Search'],
                ['companion', 'Anime Companion'],
              ] as Array<[SettingsTab, string]>
            ).map(([id, tabLabel]) => (
              <button
                key={id}
                type="button"
                data-testid={`settings-tab-${id}`}
                className={activeSection === id ? 'is-active' : ''}
                onClick={() => setActiveSection(id)}
              >
                {tabLabel}
              </button>
            ))}
          </nav>

          <div className="settings-panel">
            {activeSection === 'general' && (
              <div className="settings-section-content">
                <h3>General &amp; Shells</h3>

                <label className="settings-row">
                  <div>
                    <strong>Default Shell</strong>
                    <p>Shell profile used when opening new tabs</p>
                  </div>
                  <select
                    aria-label="Default Shell"
                    value={config.general.defaultShell}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        general: { ...prev.general, defaultShell: e.target.value },
                      }))
                    }
                  >
                    <option value="auto">Auto-detect</option>
                    {shells.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Scrollback Lines</strong>
                    <p>Maximum history lines kept per terminal tab (100 - 100,000)</p>
                  </div>
                  <input
                    type="number"
                    aria-label="Scrollback Lines"
                    min={100}
                    max={100000}
                    step={500}
                    value={config.general.scrollback}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 100 && val <= 100000) {
                        void updateConfig((prev) => ({
                          ...prev,
                          general: { ...prev.general, scrollback: Math.floor(val) },
                        }));
                      }
                    }}
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Copy on Select</strong>
                    <p>Automatically copy highlighted terminal text to clipboard</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.general.copyOnSelect}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        general: { ...prev.general, copyOnSelect: e.target.checked },
                      }))
                    }
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Restore Window Bounds</strong>
                    <p>Remember window size and screen position across launches</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.window.restoreBounds}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        window: { ...prev.window, restoreBounds: e.target.checked },
                      }))
                    }
                  />
                </label>

                <div className="settings-toggle-row">
                  <div>
                    <strong>Check for Updates</strong>
                    <p>
                      Notify when a newer Yot release is available
                      {updateCheckStatus?.message ? ` — ${updateCheckStatus.message}` : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      className="topbar-btn"
                      data-testid="btn-check-updates"
                      onClick={() =>
                        void window.yot.checkForUpdates().then((res) => setUpdateCheckStatus(res))
                      }
                    >
                      Check Now
                    </button>
                    <input
                      type="checkbox"
                      aria-label="Check for Updates"
                      checked={config.general.checkUpdates}
                      onChange={(e) =>
                        void updateConfig((prev) => ({
                          ...prev,
                          general: { ...prev.general, checkUpdates: e.target.checked },
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="config-path-box">
                  <span>Config File Location</span>
                  <code data-testid="settings-config-path">{configPath || 'Loading...'}</code>
                </div>
              </div>
            )}

            {activeSection === 'appearance' && (
              <div className="settings-section-content">
                <div className="settings-section-head">
                  <h3>Appearance &amp; Fonts</h3>
                  <button
                    type="button"
                    className="topbar-btn"
                    onClick={() => {
                      onClose();
                      onOpenThemeStudio();
                    }}
                  >
                    <Palette size={13} />
                    <span>Open Theme Studio</span>
                  </button>
                </div>

                <label className="settings-row">
                  <div>
                    <strong>Active Theme</strong>
                    <p>Applies immediately without restarting open shells</p>
                  </div>
                  <select
                    aria-label="Active Theme"
                    data-testid="settings-theme-select"
                    value={config.appearance.theme}
                    onChange={(e) => {
                      const themeId = e.target.value;
                      const chosen = allThemes.find((t) => t.id === themeId) ?? BUILTIN_THEMES[0];
                      void updateConfig((prev) => applyThemePresetToConfig(prev, chosen));
                    }}
                  >
                    {allThemes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Font Size ({config.appearance.fontSize}px)</strong>
                    <p>Terminal glyph size in pixels</p>
                  </div>
                  <input
                    type="number"
                    aria-label="Settings Font Size"
                    min={8}
                    max={32}
                    value={config.appearance.fontSize}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 8 && val <= 32) {
                        void updateConfig((prev) => ({
                          ...prev,
                          appearance: { ...prev.appearance, fontSize: Math.floor(val) },
                        }));
                      }
                    }}
                  />
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Cursor Style</strong>
                    <p>Shape of the active terminal cursor</p>
                  </div>
                  <select
                    aria-label="Settings Cursor Style"
                    value={config.appearance.cursorStyle}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        appearance: {
                          ...prev.appearance,
                          cursorStyle: e.target.value as CursorStyle,
                        },
                      }))
                    }
                  >
                    <option value="block">Block</option>
                    <option value="underline">Underline</option>
                    <option value="bar">Bar</option>
                  </select>
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Pixel UI Mode</strong>
                    <p>Enable pixel-art UI borders, Silkscreen headers, and stepped shadows</p>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="toggle-pixel-mode"
                    checked={config.appearance.pixelMode}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, pixelMode: e.target.checked },
                      }))
                    }
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Falling Leaves Overlay</strong>
                    <p>Gentle drifting anime sakura &amp; autumn leaves across the terminal</p>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="toggle-falling-leaves"
                    checked={config.appearance.fallingLeaves}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, fallingLeaves: e.target.checked },
                      }))
                    }
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>CRT Scanlines</strong>
                    <p>Non-blocking retro monitor scanline overlay over terminal</p>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="toggle-crt-effect"
                    checked={config.appearance.crtEffect.enabled}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        appearance: {
                          ...prev.appearance,
                          crtEffect: { ...prev.appearance.crtEffect, enabled: e.target.checked },
                        },
                      }))
                    }
                  />
                </label>

                {config.appearance.crtEffect.enabled && (
                  <>
                    <label className="settings-row">
                      <div>
                        <strong>
                          Scanline Intensity (
                          {Math.round(config.appearance.crtEffect.scanlineOpacity * 100)}%)
                        </strong>
                        <p>Adjust darkness of CRT scanlines</p>
                      </div>
                      <input
                        type="range"
                        min={0.02}
                        max={0.5}
                        step={0.02}
                        value={config.appearance.crtEffect.scanlineOpacity}
                        onChange={(e) =>
                          void updateConfig((prev) => ({
                            ...prev,
                            appearance: {
                              ...prev.appearance,
                              crtEffect: {
                                ...prev.appearance.crtEffect,
                                scanlineOpacity: Number(e.target.value),
                              },
                            },
                          }))
                        }
                      />
                    </label>
                    <label className="settings-toggle-row">
                      <div>
                        <strong>CRT Vignette</strong>
                        <p>Subtle curved phosphor edge glow</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={config.appearance.crtEffect.vignette}
                        onChange={(e) =>
                          void updateConfig((prev) => ({
                            ...prev,
                            appearance: {
                              ...prev.appearance,
                              crtEffect: {
                                ...prev.appearance.crtEffect,
                                vignette: e.target.checked,
                              },
                            },
                          }))
                        }
                      />
                    </label>
                  </>
                )}
              </div>
            )}

            {activeSection === 'shortcuts' && (
              <div className="settings-section-content">
                <h3>Shortcut &amp; App Launcher Manager</h3>
                <p className="settings-note">
                  Trigger shortcuts via keybinding, terminal alias (e.g. <code>@proj</code> +
                  Enter), or the <code>Ctrl+K</code> launcher palette.
                </p>

                <form className="shortcut-form" onSubmit={handleAddShortcut}>
                  <div className="shortcut-form-grid">
                    <label>
                      <span>Label</span>
                      <input
                        type="text"
                        placeholder="Open Projects"
                        data-testid="shortcut-input-label"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                      />
                    </label>
                    <label>
                      <span>Type</span>
                      <select
                        aria-label="Shortcut Type"
                        data-testid="shortcut-input-kind"
                        value={kind}
                        onChange={(e) => setKind(e.target.value as ShortcutConfig['kind'])}
                      >
                        <option value="app">App</option>
                        <option value="folder">Folder</option>
                        <option value="url">URL</option>
                        <option value="command">Terminal Command</option>
                      </select>
                    </label>
                    <label className="shortcut-span-2">
                      <span>Target (path, URL, app, or command)</span>
                      <input
                        type="text"
                        placeholder={
                          kind === 'url'
                            ? 'https://github.com'
                            : kind === 'folder'
                              ? '~/projects'
                              : kind === 'command'
                                ? 'git status'
                                : 'code'
                        }
                        data-testid="shortcut-input-target"
                        value={target}
                        onChange={(e) => setTarget(e.target.value)}
                      />
                    </label>

                    {installedApps.length > 0 && (
                      <label className="shortcut-span-2">
                        <span>Or pick an installed OS app</span>
                        <select
                          aria-label="Pick installed app"
                          defaultValue=""
                          onChange={(e) => {
                            const appEntry = installedApps.find((a) => a.id === e.target.value);
                            if (appEntry) {
                              setKind('app');
                              setLabel(appEntry.name);
                              setTarget(appEntry.executable);
                            }
                          }}
                        >
                          <option value="">Select installed app...</option>
                          {installedApps.slice(0, 80).map((appEntry) => (
                            <option key={appEntry.id} value={appEntry.id}>
                              {appEntry.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    <label>
                      <span>Keybinding (click &amp; press keys)</span>
                      <div className="key-recorder-row">
                        <input
                          type="text"
                          readOnly
                          data-testid="shortcut-input-keybinding"
                          placeholder={recordingKey ? 'Press key combo...' : 'Ctrl+Alt+P'}
                          value={keybinding}
                          onFocus={() => setRecordingKey(true)}
                          onBlur={() => setRecordingKey(false)}
                          onKeyDown={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (e.key === 'Backspace' || e.key === 'Escape') {
                              setKeybinding('');
                              return;
                            }
                            const combo = formatKeyEventCombo(e);
                            if (combo) {
                              setKeybinding(combo);
                            }
                          }}
                        />
                        {keybinding && (
                          <button
                            type="button"
                            className="drawer-icon-btn"
                            title="Clear keybinding"
                            onClick={() => setKeybinding('')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    </label>

                    <label>
                      <span>Terminal Alias (optional)</span>
                      <input
                        type="text"
                        placeholder="@proj"
                        data-testid="shortcut-input-alias"
                        value={alias}
                        onChange={(e) => setAlias(e.target.value)}
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="shortcut-add-btn"
                    data-testid="btn-add-shortcut"
                    disabled={!label.trim() || !target.trim()}
                  >
                    <Plus size={13} />
                    <span>Add Shortcut</span>
                  </button>
                </form>

                {config.shortcuts.length === 0 ? (
                  <p className="settings-empty">No custom shortcuts configured yet.</p>
                ) : (
                  <ul className="settings-list" data-testid="settings-shortcuts-list">
                    {config.shortcuts.map((s) => (
                      <li key={s.id} data-testid={`shortcut-row-${s.id}`}>
                        <div className="shortcut-row-meta">
                          <strong>{s.label}</strong>
                          <span>
                            {s.kind}: <code>{s.target}</code>
                            {s.keybinding ? ` · ${s.keybinding}` : ''}
                            {s.alias ? ` · alias: ${s.alias}` : ''}
                          </span>
                        </div>
                        <div className="shortcut-row-actions">
                          <button
                            type="button"
                            className="drawer-icon-btn"
                            title={`Run ${s.label}`}
                            onClick={() => onRunShortcut(s)}
                          >
                            <Play size={12} />
                          </button>
                          <button
                            type="button"
                            className="drawer-icon-btn"
                            data-testid={`btn-delete-shortcut-${s.id}`}
                            title={`Delete ${s.label}`}
                            onClick={() => handleDeleteShortcut(s.id)}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeSection === 'search' && (
              <div className="settings-section-content">
                <div className="settings-section-head">
                  <h3>Instant File Search</h3>
                  <button
                    type="button"
                    className="topbar-btn"
                    data-testid="btn-settings-rebuild-index"
                    onClick={() => void window.yot.rebuildSearchIndex()}
                  >
                    Rebuild Index Now
                  </button>
                </div>

                <label className="settings-row">
                  <div>
                    <strong>Search Hotkey</strong>
                    <p>Global shortcut to open Instant Find (also Ctrl+P or /find)</p>
                  </div>
                  <input
                    type="text"
                    value={config.search.hotkey}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        search: { ...prev.search, hotkey: e.target.value || 'Ctrl+Shift+F' },
                      }))
                    }
                  />
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Indexed Roots (comma-separated)</strong>
                    <p>Folders or drives indexed in background (e.g. ~, D:\Projects)</p>
                  </div>
                  <input
                    type="text"
                    aria-label="Indexed Roots"
                    data-testid="settings-search-roots"
                    value={config.search.roots.join(', ')}
                    onChange={(e) => {
                      const roots = e.target.value
                        .split(',')
                        .map((r) => r.trim())
                        .filter(Boolean);
                      void updateConfig((prev) => ({
                        ...prev,
                        search: { ...prev.search, roots: roots.length > 0 ? roots : ['~'] },
                      }));
                    }}
                  />
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Exclude Globs (comma-separated)</strong>
                    <p>Directories skipped during fast indexing</p>
                  </div>
                  <input
                    type="text"
                    aria-label="Exclude Globs"
                    value={config.search.excludeGlobs.join(', ')}
                    onChange={(e) => {
                      const excludeGlobs = e.target.value
                        .split(',')
                        .map((g) => g.trim())
                        .filter(Boolean);
                      void updateConfig((prev) => ({
                        ...prev,
                        search: { ...prev.search, excludeGlobs },
                      }));
                    }}
                  />
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Max Index Files</strong>
                    <p>Safety cap on indexed files (1,000 - 1,000,000)</p>
                  </div>
                  <input
                    type="number"
                    aria-label="Max Index Files"
                    min={1000}
                    max={1000000}
                    step={10000}
                    value={config.search.maxIndexFiles}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 1000 && val <= 1000000) {
                        void updateConfig((prev) => ({
                          ...prev,
                          search: { ...prev.search, maxIndexFiles: Math.floor(val) },
                        }));
                      }
                    }}
                  />
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Default Action</strong>
                    <p>Action triggered on Enter for a file search result</p>
                  </div>
                  <select
                    aria-label="Default Search Action"
                    value={config.search.defaultAction}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        search: {
                          ...prev.search,
                          defaultAction: e.target.value as
                            'copy-path' | 'cd-folder' | 'insert-path' | 'open-file',
                        },
                      }))
                    }
                  >
                    <option value="cd-folder">Jump (cd) to Folder</option>
                    <option value="copy-path">Copy Exact Path</option>
                    <option value="insert-path">Insert Path at Prompt</option>
                    <option value="open-file">Open File</option>
                  </select>
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Include Hidden Files</strong>
                    <p>Include dotfiles and hidden directories when indexing</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.search.includeHidden}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        search: { ...prev.search, includeHidden: e.target.checked },
                      }))
                    }
                  />
                </label>
              </div>
            )}

            {activeSection === 'companion' && (
              <div className="settings-section-content">
                <h3>Anime Companion Sprites</h3>

                <label className="settings-toggle-row">
                  <div>
                    <strong>Enable Companion Sprite</strong>
                    <p>Show animated 2D pixel character in terminal corner</p>
                  </div>
                  <input
                    type="checkbox"
                    data-testid="toggle-companion-enabled"
                    checked={config.companion.enabled}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        companion: { ...prev.companion, enabled: e.target.checked },
                      }))
                    }
                  />
                </label>

                <div className="sprite-picker-grid" data-testid="sprite-picker-grid">
                  {sprites.map((pack) => {
                    const selected = config.companion.characterId === pack.manifest.id;
                    const cols = pack.manifest.animations.idle.frames;
                    return (
                      <div
                        key={pack.manifest.id}
                        className={`sprite-card ${selected ? 'is-selected' : ''}`}
                        data-testid={`sprite-card-${pack.manifest.id}`}
                      >
                        <button
                          type="button"
                          className="sprite-card-select"
                          onClick={() =>
                            void updateConfig((prev) => ({
                              ...prev,
                              companion: { ...prev.companion, characterId: pack.manifest.id },
                            }))
                          }
                        >
                          <SpritePreviewCanvas
                            sheetDataUrl={pack.sheetDataUrl}
                            cols={cols}
                            rows={4}
                            fps={pack.manifest.fps}
                            displaySize={44}
                          />
                          <div className="sprite-card-meta">
                            <strong>{pack.manifest.name}</strong>
                            <small>{pack.manifest.license}</small>
                          </div>
                          {selected && <Check size={14} className="theme-check-icon" />}
                        </button>
                        {!pack.isBuiltin && (
                          <button
                            type="button"
                            className="theme-delete-btn"
                            title={`Delete ${pack.manifest.name}`}
                            onClick={() => {
                              void window.yot.deleteCustomSprite(pack.manifest.id).then(() => {
                                if (selected) {
                                  void updateConfig((prev) => ({
                                    ...prev,
                                    companion: { ...prev.companion, characterId: 'bit-neko' },
                                  }));
                                }
                                onSpritesChanged();
                              });
                            }}
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="reaction-preview-bar">
                  <span>Preview reaction:</span>
                  {(['idle', 'typing', 'success', 'error'] as SpriteAnimationName[]).map((anim) => (
                    <button
                      key={anim}
                      type="button"
                      className="topbar-btn"
                      data-testid={`preview-reaction-${anim}`}
                      onClick={() => onPreviewReaction(anim)}
                    >
                      {anim}
                    </button>
                  ))}
                </div>

                <label className="settings-row">
                  <div>
                    <strong>Position</strong>
                    <p>Corner anchor inside the terminal viewport</p>
                  </div>
                  <select
                    aria-label="Companion Position"
                    value={config.companion.position}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        companion: {
                          ...prev.companion,
                          position: e.target.value as 'bottom-right' | 'bottom-left' | 'top-right',
                        },
                      }))
                    }
                  >
                    <option value="bottom-right">Bottom Right</option>
                    <option value="bottom-left">Bottom Left</option>
                    <option value="top-right">Top Right</option>
                  </select>
                </label>

                <label className="settings-row">
                  <div>
                    <strong>Sprite Scale ({config.companion.scale}x)</strong>
                    <p>Integer pixel scaling for crisp edges</p>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    step={1}
                    value={config.companion.scale}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        companion: { ...prev.companion, scale: Number(e.target.value) },
                      }))
                    }
                  />
                </label>

                <label className="settings-row">
                  <div>
                    <strong>
                      Companion Opacity ({Math.round(config.companion.opacity * 100)}%)
                    </strong>
                    <p>Adjust transparency of the corner character sprite</p>
                  </div>
                  <input
                    type="range"
                    aria-label="Companion Opacity"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={config.companion.opacity}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        companion: { ...prev.companion, opacity: Number(e.target.value) },
                      }))
                    }
                  />
                </label>

                <label className="settings-toggle-row">
                  <div>
                    <strong>React to Command Exit Status</strong>
                    <p>Plays success/error animation on OSC 133 shell exit codes</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.companion.reactToCommands}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        companion: { ...prev.companion, reactToCommands: e.target.checked },
                      }))
                    }
                  />
                </label>

                {(() => {
                  const hook = getShellIntegrationSnippet(shells[0]?.id ?? 'bash');
                  return (
                    <div className="config-path-box">
                      <div className="settings-section-head">
                        <span>Optional Shell Hook ({hook.title})</span>
                        <button
                          type="button"
                          className="drawer-link-btn"
                          onClick={() => {
                            void navigator.clipboard.writeText(hook.snippet);
                            setCopiedHook(true);
                            setTimeout(() => setCopiedHook(false), 1500);
                          }}
                        >
                          <Copy size={11} />
                          <span>{copiedHook ? 'Copied!' : 'Copy Snippet'}</span>
                        </button>
                      </div>
                      <code>{hook.snippet}</code>
                    </div>
                  );
                })()}

                <form
                  className="shortcut-form"
                  data-testid="sprite-importer-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!spriteDataUrl || !spriteImgSize || !spriteName.trim()) return;
                    setSpriteError(null);
                    void window.yot
                      .importSprite({
                        name: spriteName.trim(),
                        sheetBase64: spriteDataUrl,
                        cols: spriteCols,
                        rows: spriteRows,
                        imageWidth: spriteImgSize.width,
                        imageHeight: spriteImgSize.height,
                        fps: spriteFps,
                      })
                      .then((created) => {
                        onSpritesChanged();
                        void updateConfig((prev) => ({
                          ...prev,
                          companion: {
                            ...prev.companion,
                            enabled: true,
                            characterId: created.manifest.id,
                          },
                        }));
                        setSpriteName('');
                        setSpriteDataUrl('');
                        setSpriteImgSize(null);
                      })
                      .catch((err: unknown) => {
                        setSpriteError(err instanceof Error ? err.message : String(err));
                      });
                  }}
                >
                  <strong>Import Custom PNG Sprite Sheet</strong>
                  <div className="shortcut-form-grid">
                    <label>
                      <span>Character Name</span>
                      <input
                        type="text"
                        placeholder="My Mascot"
                        data-testid="sprite-import-name"
                        value={spriteName}
                        onChange={(e) => setSpriteName(e.target.value)}
                      />
                    </label>
                    <label>
                      <span>PNG Sprite Sheet</span>
                      <input
                        type="file"
                        accept="image/png"
                        data-testid="sprite-import-file"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setSpriteError(null);
                          const reader = new FileReader();
                          reader.onload = () => {
                            const url = typeof reader.result === 'string' ? reader.result : '';
                            if (!url) return;
                            const img = new Image();
                            img.onload = () => {
                              setSpriteImgSize({ width: img.width, height: img.height });
                              setSpriteDataUrl(url);
                              if (!spriteName.trim()) {
                                setSpriteName(file.name.replace(/\.png$/i, ''));
                              }
                            };
                            img.src = url;
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                    <label>
                      <span>Columns (Frames per row)</span>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        data-testid="sprite-import-cols"
                        value={spriteCols}
                        onChange={(e) => setSpriteCols(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </label>
                    <label>
                      <span>Rows (idle, typing, ok, err)</span>
                      <input
                        type="number"
                        min={1}
                        max={16}
                        data-testid="sprite-import-rows"
                        value={spriteRows}
                        onChange={(e) => setSpriteRows(Math.max(1, Number(e.target.value) || 1))}
                      />
                    </label>
                    <label>
                      <span>FPS</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={spriteFps}
                        onChange={(e) => setSpriteFps(Math.max(1, Number(e.target.value) || 8))}
                      />
                    </label>
                    {spriteDataUrl && spriteImgSize && (
                      <div className="sprite-import-preview">
                        <SpritePreviewCanvas
                          sheetDataUrl={spriteDataUrl}
                          cols={spriteCols}
                          rows={spriteRows}
                          fps={spriteFps}
                          displaySize={48}
                        />
                        <span>
                          Frame: {Math.floor(spriteImgSize.width / spriteCols)}&times;
                          {Math.floor(spriteImgSize.height / spriteRows)}px
                        </span>
                      </div>
                    )}
                  </div>
                  {spriteError && <span className="search-miss">{spriteError}</span>}
                  <button
                    type="submit"
                    className="shortcut-add-btn"
                    data-testid="btn-import-sprite"
                    disabled={!spriteDataUrl || !spriteImgSize || !spriteName.trim()}
                  >
                    <Upload size={13} />
                    <span>Import Sprite</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
