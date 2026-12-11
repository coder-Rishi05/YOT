import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileSearch,
  Gamepad2,
  Palette,
  Plus,
  Search,
  Settings,
  X,
  Zap,
} from 'lucide-react';
import type { ShellProfile, WindowState } from '@shared/ipc';
import type { TabItem } from '../store/tabs-store';

export interface TitleBarProps {
  windowState: WindowState;
  tabs: TabItem[];
  activeTabId: string | null;
  renamingTabId: string | null;
  shells: ShellProfile[];
  onSelectTab: (tabId: string) => void;
  onNewTab: (shellId?: string) => void;
  onCloseTab: (tabId: string) => void;
  onStartRename: (tabId: string) => void;
  onCommitRename: (tabId: string, nextTitle: string) => void;
  onCancelRename: () => void;
  onReorderTabs: (fromId: string, toId: string) => void;
  onToggleSearch: () => void;
  onToggleThemeEditor: () => void;
  themeEditorOpen: boolean;
  onTogglePixelerated: () => void;
  pixeleratedActive: boolean;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenFastSearch: () => void;
}

export function TitleBar({
  windowState,
  tabs,
  activeTabId,
  renamingTabId,
  shells,
  onSelectTab,
  onNewTab,
  onCloseTab,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onReorderTabs,
  onToggleSearch,
  onToggleThemeEditor,
  themeEditorOpen,
  onTogglePixelerated,
  pixeleratedActive,
  onOpenSettings,
  onOpenShortcuts,
  onOpenFastSearch,
}: TitleBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [dragSourceId, setDragSourceId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!renamingTabId) return;
    const raf = requestAnimationFrame(() => {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    });
    return () => cancelAnimationFrame(raf);
  }, [renamingTabId]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const handleTitleBarDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-no-drag="true"]')) return;
    void window.yot.windowToggleMaximize();
  };

  const beginInlineRename = (tab: TabItem) => {
    setDraftTitle(tab.customTitle ?? tab.title);
    onStartRename(tab.id);
  };

  return (
    <header
      className={`titlebar ${windowState.isFocused ? 'is-focused' : 'is-blurred'}`}
      data-testid="titlebar"
      onDoubleClick={handleTitleBarDoubleClick}
    >
      <div className="titlebar-top-resize-strip" aria-hidden="true" />

      <div className="titlebar-left" data-no-drag="true">
        <div className="traffic-lights" data-testid="traffic-lights">
          <button
            type="button"
            className="traffic-light traffic-close"
            data-testid="btn-close"
            aria-label="Close window"
            title="Close"
            onClick={() => void window.yot.windowClose()}
          >
            <span className="traffic-glyph" aria-hidden="true">
              &times;
            </span>
          </button>
          <button
            type="button"
            className="traffic-light traffic-minimize"
            data-testid="btn-minimize"
            aria-label="Minimize window"
            title="Minimize"
            onClick={() => void window.yot.windowMinimize()}
          >
            <span className="traffic-glyph" aria-hidden="true">
              &minus;
            </span>
          </button>
          <button
            type="button"
            className="traffic-light traffic-maximize"
            data-testid="btn-maximize"
            aria-label={windowState.isMaximized ? 'Restore window' : 'Maximize window'}
            title={windowState.isMaximized ? 'Restore' : 'Maximize'}
            onClick={() => void window.yot.windowToggleMaximize()}
          >
            <span className="traffic-glyph" aria-hidden="true">
              {windowState.isMaximized ? '▫' : '+'}
            </span>
          </button>
        </div>
      </div>

      <div className="titlebar-tabs-area">
        <div
          className="tab-strip"
          data-testid="tab-strip"
          role="tablist"
          aria-label="Terminal tabs"
        >
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            const isRenaming = tab.id === renamingTabId;
            const displayTitle = tab.customTitle ?? tab.title;

            return (
              <div
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                data-no-drag="true"
                data-testid={`tab-${tab.id}`}
                data-active={isActive ? 'true' : 'false'}
                className={[
                  'tab-item',
                  isActive ? 'is-active' : '',
                  dragOverId === tab.id ? 'is-drag-over' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                draggable={!isRenaming}
                onClick={() => onSelectTab(tab.id)}
                onMouseDown={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    onCloseTab(tab.id);
                  }
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  beginInlineRename(tab);
                }}
                onDragStart={(e) => {
                  setDragSourceId(tab.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', tab.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== tab.id) {
                    setDragOverId(tab.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === tab.id) {
                    setDragOverId(null);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const fromId = dragSourceId ?? e.dataTransfer.getData('text/plain');
                  setDragSourceId(null);
                  setDragOverId(null);
                  if (fromId && fromId !== tab.id) {
                    onReorderTabs(fromId, tab.id);
                  }
                }}
                onDragEnd={() => {
                  setDragSourceId(null);
                  setDragOverId(null);
                }}
              >
                <span className={`tab-status-dot status-${tab.status}`} aria-hidden="true" />
                {isRenaming ? (
                  <input
                    ref={renameInputRef}
                    type="text"
                    className="tab-rename-input"
                    data-testid="tab-rename-input"
                    aria-label="Rename tab"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        onCommitRename(tab.id, draftTitle);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        onCancelRename();
                      }
                    }}
                    onBlur={() => onCommitRename(tab.id, draftTitle)}
                  />
                ) : (
                  <span className="tab-title" title={displayTitle}>
                    {displayTitle}
                  </span>
                )}
                <button
                  type="button"
                  className="tab-close-btn"
                  data-testid={`tab-close-${tab.id}`}
                  aria-label={`Close ${displayTitle}`}
                  title="Close tab (Ctrl+Shift+W)"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
        </div>

        <div className="new-tab-group" data-no-drag="true" ref={menuRef}>
          <button
            type="button"
            className="new-tab-btn"
            data-testid="btn-new-tab"
            aria-label="New tab"
            title="New Tab (Ctrl+Shift+T)"
            onClick={() => onNewTab()}
          >
            <Plus size={14} />
          </button>
          {shells.length > 0 && (
            <button
              type="button"
              className="shell-menu-btn"
              data-testid="btn-shell-menu"
              aria-label="Choose shell for new tab"
              aria-expanded={menuOpen}
              title="New tab with shell..."
              onClick={() => setMenuOpen((o) => !o)}
            >
              <ChevronDown size={13} />
            </button>
          )}
          {menuOpen && (
            <div className="shell-dropdown" data-testid="shell-dropdown" role="menu">
              {shells.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="menuitem"
                  data-testid={`shell-option-${s.id}`}
                  onClick={() => {
                    setMenuOpen(false);
                    onNewTab(s.id);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="titlebar-drag-spacer" data-testid="titlebar-drag-region" />
      </div>

      <div className="titlebar-right" data-no-drag="true">
        <button
          type="button"
          className="topbar-btn"
          data-testid="btn-fast-search"
          title="Instant File Search (Ctrl+Shift+F / Ctrl+P)"
          aria-label="Instant File Search"
          onClick={onOpenFastSearch}
        >
          <FileSearch size={13} strokeWidth={2.2} />
          <span>Files</span>
        </button>
        <button
          type="button"
          className="topbar-btn"
          data-testid="btn-shortcuts"
          title="Shortcuts & App Launcher (Ctrl+K)"
          aria-label="Shortcuts"
          onClick={onOpenShortcuts}
        >
          <Zap size={13} strokeWidth={2.2} />
          <span>Launch</span>
        </button>
        <button
          type="button"
          className={`topbar-btn ${pixeleratedActive ? 'is-active' : ''}`}
          data-testid="btn-pixelerated-mode"
          title="Toggle Pixelerated Mode (Pixel Fonts, Graphics & Character)"
          aria-label="Pixelerated Mode"
          onClick={onTogglePixelerated}
        >
          <Gamepad2 size={13} strokeWidth={2.2} />
        </button>
        <button
          type="button"
          className={`topbar-btn ${themeEditorOpen ? 'is-active' : ''}`}
          data-testid="btn-themes"
          title="Theme Studio"
          aria-label="Theme Studio"
          onClick={onToggleThemeEditor}
        >
          <Palette size={13} strokeWidth={2.2} />
          <span>Themes</span>
        </button>
        <button
          type="button"
          className="topbar-btn"
          title="Find in terminal (Ctrl+F)"
          aria-label="Find in terminal"
          onClick={onToggleSearch}
        >
          <Search size={13} strokeWidth={2.2} />
          <span>Find</span>
        </button>
        <button
          type="button"
          className="topbar-btn"
          data-testid="btn-settings"
          title="Settings (Ctrl+,)"
          aria-label="Settings"
          onClick={onOpenSettings}
        >
          <Settings size={13} strokeWidth={2.2} />
        </button>
      </div>
    </header>
  );
}
