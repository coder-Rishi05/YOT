import { useState } from 'react';
import { ExternalLink, Palette, Settings as SettingsIcon, X } from 'lucide-react';
import type { ShellProfile } from '@shared/ipc';
import type { CursorStyle } from '@shared/themes';
import { BUILTIN_THEMES } from '@shared/themes';
import { useConfigStore } from '../store/config-store';
import { getAllThemes } from '../store/theme-store';

export interface SettingsModalProps {
  open: boolean;
  shells: ShellProfile[];
  onClose: () => void;
  onOpenThemeStudio: () => void;
}

type SettingsTab = 'general' | 'appearance' | 'shortcuts' | 'search' | 'companion';

export function SettingsModal({ open, shells, onClose, onOpenThemeStudio }: SettingsModalProps) {
  const config = useConfigStore((s) => s.config);
  const configPath = useConfigStore((s) => s.configPath);
  const updateConfig = useConfigStore((s) => s.updateConfig);

  const [activeSection, setActiveSection] = useState<SettingsTab>('general');

  if (!open) return null;

  const allThemes = getAllThemes(config.appearance.customThemes);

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
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                data-testid={`settings-tab-${id}`}
                className={activeSection === id ? 'is-active' : ''}
                onClick={() => setActiveSection(id)}
              >
                {label}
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

                <label className="settings-toggle-row">
                  <div>
                    <strong>Check for Updates</strong>
                    <p>Notify when a newer Yot release is available</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.general.checkUpdates}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        general: { ...prev.general, checkUpdates: e.target.checked },
                      }))
                    }
                  />
                </label>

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
                      void updateConfig((prev) => ({
                        ...prev,
                        window: {
                          ...prev.window,
                          opacity: chosen.opacity,
                          blur: chosen.blur,
                        },
                        appearance: {
                          ...prev.appearance,
                          theme: themeId,
                          fontFamily: chosen.fontFamily,
                          fontSize: chosen.fontSize,
                          lineHeight: chosen.lineHeight,
                          cursorStyle: chosen.cursorStyle,
                          cursorBlink: chosen.cursorBlink,
                          customOverrides: {},
                        },
                      }));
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
                    <p>Enable pixel-art UI borders and retro accents (expanded in Phase 8)</p>
                  </div>
                  <input
                    type="checkbox"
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
                    <strong>CRT Scanlines</strong>
                    <p>Optional retro monitor scanline overlay (expanded in Phase 8)</p>
                  </div>
                  <input
                    type="checkbox"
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
              </div>
            )}

            {activeSection === 'shortcuts' && (
              <div className="settings-section-content">
                <h3>Custom Shortcuts</h3>
                <p className="settings-note">
                  Configured shortcuts live in <code>config.jsonc</code>. OS app/URL/folder
                  launching is wired in Phase 6.
                </p>
                {config.shortcuts.length === 0 ? (
                  <p className="settings-empty">No custom shortcuts configured yet.</p>
                ) : (
                  <ul className="settings-list">
                    {config.shortcuts.map((s) => (
                      <li key={s.id}>
                        <strong>{s.label}</strong>
                        <span>
                          {s.kind}: {s.target} {s.keybinding ? `(${s.keybinding})` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {activeSection === 'search' && (
              <div className="settings-section-content">
                <h3>Instant File Search</h3>

                <label className="settings-row">
                  <div>
                    <strong>Search Hotkey</strong>
                    <p>Global shortcut to open Instant Find (Phase 7)</p>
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
                    <p>Show animated 2D pixel sprite in terminal corner (Phase 8)</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.companion.enabled}
                    onChange={(e) =>
                      void updateConfig((prev) => ({
                        ...prev,
                        companion: { ...prev.companion, enabled: e.target.checked },
                      }))
                    }
                  />
                </label>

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
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
