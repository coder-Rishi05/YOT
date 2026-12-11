import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { ShortcutConfig } from '@shared/config-schema';
import type { WindowState } from '@shared/ipc';
import { FastSearchModal } from './components/FastSearchModal';
import { SettingsModal } from './components/SettingsModal';
import { ShortcutPalette } from './components/ShortcutPalette';
import { TerminalPane } from './components/TerminalPane';
import { ThemeEditorDrawer } from './components/ThemeEditorDrawer';
import { TitleBar } from './components/TitleBar';
import { useConfigStore } from './store/config-store';
import { useTabsStore } from './store/tabs-store';
import { applyThemeCssVars, resolveThemeFromConfig, useThemeStore } from './store/theme-store';
import { matchUserShortcut } from './utils/shortcuts';
import { matchTabShortcut } from './utils/tab-shortcuts';

const INITIAL_WINDOW_STATE: WindowState = {
  isMaximized: false,
  isFocused: true,
  platform: 'win32',
  sessionType: 'windows',
};

export function App() {
  const tabs = useTabsStore((s) => s.tabs);
  const activeTabId = useTabsStore((s) => s.activeTabId);
  const renamingTabId = useTabsStore((s) => s.renamingTabId);
  const shells = useTabsStore((s) => s.shells);

  const setShells = useTabsStore((s) => s.setShells);
  const createTab = useTabsStore((s) => s.createTab);
  const closeTab = useTabsStore((s) => s.closeTab);
  const setActiveTab = useTabsStore((s) => s.setActiveTab);
  const cycleTab = useTabsStore((s) => s.cycleTab);
  const jumpToTabIndex = useTabsStore((s) => s.jumpToTabIndex);
  const startRename = useTabsStore((s) => s.startRename);
  const commitRename = useTabsStore((s) => s.commitRename);
  const cancelRename = useTabsStore((s) => s.cancelRename);
  const setAutoTitle = useTabsStore((s) => s.setAutoTitle);
  const reorderTabs = useTabsStore((s) => s.reorderTabs);
  const markTabRunning = useTabsStore((s) => s.markTabRunning);
  const markTabExited = useTabsStore((s) => s.markTabExited);
  const restartTab = useTabsStore((s) => s.restartTab);
  const setTabSearchOpen = useTabsStore((s) => s.setTabSearchOpen);

  const config = useConfigStore((s) => s.config);
  const configError = useConfigStore((s) => s.error);
  const settingsOpen = useConfigStore((s) => s.settingsOpen);
  const applySnapshot = useConfigStore((s) => s.applySnapshot);
  const setSettingsOpen = useConfigStore((s) => s.setSettingsOpen);
  const toggleSettings = useConfigStore((s) => s.toggleSettings);
  const dismissError = useConfigStore((s) => s.dismissError);

  const editorOpen = useThemeStore((s) => s.editorOpen);
  const setEditorOpen = useThemeStore((s) => s.setEditorOpen);
  const toggleEditor = useThemeStore((s) => s.toggleEditor);

  const resolvedTheme = useMemo(() => resolveThemeFromConfig(config), [config]);

  const [windowState, setWindowState] = useState<WindowState>(INITIAL_WINDOW_STATE);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [fastSearchOpen, setFastSearchOpen] = useState(false);
  const [fastSearchInitialQuery, setFastSearchInitialQuery] = useState('');
  const [launchError, setLaunchError] = useState<string | null>(null);

  useEffect(() => {
    applyThemeCssVars(document.documentElement, resolvedTheme);
    void window.yot.setWindowAppearance({
      opacity: resolvedTheme.opacity,
      blur: resolvedTheme.blur,
    });
  }, [resolvedTheme]);

  useEffect(() => {
    let active = true;

    void Promise.all([window.yot.getConfig(), window.yot.listShells()]).then(
      ([snapshot, available]) => {
        if (!active) return;
        applySnapshot(snapshot);
        setShells(available);
        if (useTabsStore.getState().tabs.length === 0) {
          const preferred =
            snapshot.config.general.defaultShell !== 'auto'
              ? snapshot.config.general.defaultShell
              : available[0]?.id;
          createTab(preferred);
        }
      },
    );

    const offConfig = window.yot.onConfigChange((snapshot) => {
      if (active) {
        applySnapshot(snapshot);
      }
    });

    void window.yot.getWindowState().then((state) => {
      if (active) {
        setWindowState(state);
      }
    });

    const offWindowState = window.yot.onWindowStateChange((state) => {
      if (active) {
        setWindowState(state);
      }
    });

    return () => {
      active = false;
      offConfig();
      offWindowState();
    };
  }, [applySnapshot, setShells, createTab]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      const remaining = closeTab(tabId);
      if (remaining === 0) {
        void window.yot.windowClose();
      }
    },
    [closeTab],
  );

  const handleLaunchShortcut = useCallback(async (shortcut: ShortcutConfig) => {
    setLaunchError(null);
    const currentActive = useTabsStore.getState().activeTabId ?? undefined;
    const result = await window.yot.launchShortcut({
      shortcut,
      activeTabId: currentActive,
    });
    if (!result.ok && result.error) {
      setLaunchError(`${shortcut.label}: ${result.error}`);
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && useConfigStore.getState().settingsOpen) {
        event.preventDefault();
        setSettingsOpen(false);
        return;
      }

      const currentShortcuts = useConfigStore.getState().config.shortcuts;
      const matchedUser = matchUserShortcut(event, currentShortcuts);
      if (matchedUser) {
        event.preventDefault();
        event.stopPropagation();
        void handleLaunchShortcut(matchedUser);
        return;
      }

      const action = matchTabShortcut(event);
      if (!action) return;

      event.preventDefault();
      event.stopPropagation();

      const currentActive = useTabsStore.getState().activeTabId;

      switch (action.type) {
        case 'new-tab':
          createTab();
          break;
        case 'close-tab':
          if (currentActive) {
            handleCloseTab(currentActive);
          }
          break;
        case 'next-tab':
          cycleTab(1);
          break;
        case 'prev-tab':
          cycleTab(-1);
          break;
        case 'rename-tab':
          if (currentActive) {
            startRename(currentActive);
          }
          break;
        case 'open-settings':
          toggleSettings();
          break;
        case 'open-palette':
          setPaletteOpen((open) => !open);
          break;
        case 'open-fast-search':
          setFastSearchInitialQuery('');
          setFastSearchOpen((open) => !open);
          break;
        case 'find-in-terminal':
          if (currentActive) {
            setTabSearchOpen(currentActive, true);
          }
          break;
        case 'jump-tab':
          jumpToTabIndex(action.index);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [
    createTab,
    handleCloseTab,
    handleLaunchShortcut,
    cycleTab,
    startRename,
    toggleSettings,
    setSettingsOpen,
    setTabSearchOpen,
    jumpToTabIndex,
  ]);

  const focusActiveTerminal = useCallback(() => {
    requestAnimationFrame(() => {
      const activeTextarea = document.querySelector<HTMLTextAreaElement>(
        '.terminal-pane.is-active .xterm-helper-textarea',
      );
      activeTextarea?.focus();
    });
  }, []);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;

  const shellClasses = [
    'app-shell',
    windowState.isMaximized ? 'window-maximized' : 'window-restored',
    windowState.platform === 'linux' ? 'window-linux' : 'window-windows',
  ].join(' ');

  return (
    <div
      className={shellClasses}
      data-testid="app-shell"
      data-theme-id={resolvedTheme.id}
      data-maximized={windowState.isMaximized ? 'true' : 'false'}
      data-session-type={windowState.sessionType}
    >
      <TitleBar
        windowState={windowState}
        tabs={tabs}
        activeTabId={activeTabId}
        renamingTabId={renamingTabId}
        shells={shells}
        onSelectTab={setActiveTab}
        onNewTab={(shellId) => createTab(shellId)}
        onCloseTab={handleCloseTab}
        onStartRename={startRename}
        onCommitRename={commitRename}
        onCancelRename={cancelRename}
        onReorderTabs={reorderTabs}
        onToggleSearch={() => {
          if (activeTab) {
            setTabSearchOpen(activeTab.id, !activeTab.searchOpen);
          }
        }}
        onToggleThemeEditor={toggleEditor}
        themeEditorOpen={editorOpen}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenShortcuts={() => setPaletteOpen((open) => !open)}
        onOpenFastSearch={() => {
          setFastSearchInitialQuery('');
          setFastSearchOpen((open) => !open);
        }}
      />

      <main className="terminal-host">
        {tabs.map((tab) => (
          <TerminalPane
            key={tab.id}
            tabId={tab.id}
            shellId={tab.shellId}
            theme={resolvedTheme}
            scrollback={config.general.scrollback}
            copyOnSelect={config.general.copyOnSelect}
            shortcuts={config.shortcuts}
            isActive={tab.id === activeTabId}
            searchOpen={tab.searchOpen}
            restartNonce={tab.restartNonce}
            onSearchOpenChange={setTabSearchOpen}
            onShellReady={markTabRunning}
            onShellExit={markTabExited}
            onTitleChange={setAutoTitle}
            onRestart={restartTab}
            onLaunchShortcut={(shortcut) => void handleLaunchShortcut(shortcut)}
            onOpenFastSearch={(initial) => {
              setFastSearchInitialQuery(initial ?? '');
              setFastSearchOpen(true);
            }}
          />
        ))}

        <ThemeEditorDrawer
          open={editorOpen}
          resolvedTheme={resolvedTheme}
          onClose={() => {
            setEditorOpen(false);
            focusActiveTerminal();
          }}
        />

        {(configError || launchError) && (
          <div
            className="config-error-toast"
            data-testid={configError ? 'config-error-toast' : 'launch-error-toast'}
            role="alert"
          >
            <AlertTriangle size={16} className="toast-icon" />
            <div className="toast-copy">
              <strong>
                {configError
                  ? 'Config reload error (keeping last valid settings)'
                  : 'Shortcut launch failed'}
              </strong>
              <span>{configError ?? launchError}</span>
            </div>
            {configError && (
              <button
                type="button"
                className="toast-action-btn"
                onClick={() => void window.yot.openConfigFile()}
              >
                Fix File
              </button>
            )}
            <button
              type="button"
              className="drawer-icon-btn"
              aria-label="Dismiss error"
              onClick={() => {
                if (configError) dismissError();
                if (launchError) setLaunchError(null);
              }}
            >
              <X size={13} />
            </button>
          </div>
        )}
      </main>

      {fastSearchOpen && (
        <FastSearchModal
          initialQuery={fastSearchInitialQuery}
          defaultAction={config.search.defaultAction}
          activeTabId={activeTabId ?? undefined}
          onClose={() => {
            setFastSearchOpen(false);
            focusActiveTerminal();
          }}
          onOpenSearchSettings={() => setSettingsOpen(true, 'search')}
        />
      )}

      <ShortcutPalette
        open={paletteOpen}
        shortcuts={config.shortcuts}
        onClose={() => {
          setPaletteOpen(false);
          focusActiveTerminal();
        }}
        onLaunchShortcut={(shortcut) => void handleLaunchShortcut(shortcut)}
        onOpenManager={() => setSettingsOpen(true, 'shortcuts')}
      />

      <SettingsModal
        open={settingsOpen}
        shells={shells}
        onClose={() => {
          setSettingsOpen(false);
          focusActiveTerminal();
        }}
        onOpenThemeStudio={() => setEditorOpen(true)}
        onRunShortcut={(shortcut) => void handleLaunchShortcut(shortcut)}
      />
    </div>
  );
}
