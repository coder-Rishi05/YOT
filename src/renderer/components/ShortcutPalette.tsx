import { useEffect, useMemo, useRef, useState } from 'react';
import { AppWindow, FolderOpen, Globe, Terminal, X, Zap } from 'lucide-react';
import type { ShortcutConfig } from '@shared/config-schema';
import type { InstalledAppEntry } from '@shared/ipc';

export interface ShortcutPaletteProps {
  open: boolean;
  shortcuts: ShortcutConfig[];
  onClose: () => void;
  onLaunchShortcut: (shortcut: ShortcutConfig) => void;
  onOpenManager: () => void;
}

type PaletteEntry =
  | {
      kind: 'shortcut';
      id: string;
      label: string;
      subtitle: string;
      badge?: string;
      shortcut: ShortcutConfig;
    }
  | {
      kind: 'installed-app';
      id: string;
      label: string;
      subtitle: string;
      badge?: string;
      app: InstalledAppEntry;
    };

export function ShortcutPalette({
  open,
  shortcuts,
  onClose,
  onLaunchShortcut,
  onOpenManager,
}: ShortcutPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [installedApps, setInstalledApps] = useState<InstalledAppEntry[]>([]);
  const [appsLoaded, setAppsLoaded] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    if (!appsLoaded) {
      void window.yot.listInstalledApps().then((apps) => {
        setInstalledApps(apps);
        setAppsLoaded(true);
      });
    }
    return () => cancelAnimationFrame(raf);
  }, [open, appsLoaded]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const q = query.trim().toLowerCase();
    const shortcutEntries: PaletteEntry[] = shortcuts
      .filter(
        (s) =>
          !q ||
          s.label.toLowerCase().includes(q) ||
          s.target.toLowerCase().includes(q) ||
          (s.alias ?? '').toLowerCase().includes(q),
      )
      .map((s) => ({
        kind: 'shortcut',
        id: `shortcut-${s.id}`,
        label: s.label,
        subtitle: `${s.kind}: ${s.target}`,
        badge: s.keybinding || s.alias || undefined,
        shortcut: s,
      }));

    // Only surface installed OS apps when user types a filter query or has few configured shortcuts.
    const showApps = q.length > 0 || shortcutEntries.length === 0;
    const appEntries: PaletteEntry[] = showApps
      ? installedApps
          .filter(
            (a) => !q || a.name.toLowerCase().includes(q) || a.executable.toLowerCase().includes(q),
          )
          .slice(0, 25)
          .map((a) => ({
            kind: 'installed-app',
            id: `app-${a.id}`,
            label: a.name,
            subtitle: a.executable,
            badge: 'OS App',
            app: a,
          }))
      : [];

    return [...shortcutEntries, ...appEntries];
  }, [query, shortcuts, installedApps]);

  if (!open) return null;

  const safeSelected = Math.min(selectedIndex, Math.max(0, entries.length - 1));

  const triggerEntry = (entry: PaletteEntry) => {
    if (entry.kind === 'shortcut') {
      onLaunchShortcut(entry.shortcut);
    } else {
      onLaunchShortcut({
        id: `quick-${entry.app.id}`,
        label: entry.app.name,
        kind: 'app',
        target: entry.app.executable,
        args: entry.app.args,
      });
    }
    onClose();
  };

  const renderIcon = (entry: PaletteEntry) => {
    if (entry.kind === 'installed-app') return <AppWindow size={14} />;
    switch (entry.shortcut.kind) {
      case 'folder':
        return <FolderOpen size={14} />;
      case 'url':
        return <Globe size={14} />;
      case 'command':
        return <Terminal size={14} />;
      default:
        return <Zap size={14} />;
    }
  };

  return (
    <div
      className="modal-backdrop"
      data-testid="shortcut-palette-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="palette-modal"
        data-testid="shortcut-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Shortcut Launcher"
      >
        <div className="palette-search-row">
          <Zap size={15} className="palette-icon" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Launch shortcut, app, folder, URL, or command..."
            aria-label="Filter shortcuts and apps"
            data-testid="shortcut-palette-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(i + 1, Math.max(0, entries.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && entries[safeSelected]) {
                e.preventDefault();
                triggerEntry(entries[safeSelected]);
              }
            }}
          />
          <button
            type="button"
            className="drawer-icon-btn"
            aria-label="Close Launcher"
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>

        <div className="palette-results" data-testid="shortcut-palette-results">
          {entries.length === 0 ? (
            <div className="palette-empty">
              <span>No matching shortcuts or apps found.</span>
              <button
                type="button"
                className="topbar-btn"
                onClick={() => {
                  onClose();
                  onOpenManager();
                }}
              >
                Configure Shortcuts
              </button>
            </div>
          ) : (
            entries.map((entry, idx) => (
              <button
                key={entry.id}
                type="button"
                className={`palette-item ${idx === safeSelected ? 'is-selected' : ''}`}
                data-testid={`palette-item-${entry.id}`}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => triggerEntry(entry)}
              >
                <span className="palette-item-icon">{renderIcon(entry)}</span>
                <span className="palette-item-text">
                  <strong>{entry.label}</strong>
                  <small>{entry.subtitle}</small>
                </span>
                {entry.badge && <kbd className="palette-badge">{entry.badge}</kbd>}
              </button>
            ))
          )}
        </div>

        <footer className="palette-footer">
          <span>Enter to launch &middot; Esc to close</span>
          <button
            type="button"
            className="drawer-link-btn"
            onClick={() => {
              onClose();
              onOpenManager();
            }}
          >
            Manage Shortcuts
          </button>
        </footer>
      </section>
    </div>
  );
}
