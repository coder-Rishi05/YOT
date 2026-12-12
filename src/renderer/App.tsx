import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, X } from 'lucide-react';
import type { ShortcutConfig } from '@shared/config-schema';
import type { UpdateStatusPayload, WindowState } from '@shared/ipc';
import type { LoadedSpritePack, SpriteAnimationName } from '@shared/sprites';
import { BUILTIN_THEMES, getBuiltinThemeById } from '@shared/themes';
import { AnimeCompanion } from './components/AnimeCompanion';
import { CrtOverlay } from './components/CrtOverlay';
import { FallingLeavesOverlay } from './components/FallingLeavesOverlay';
import { TerminalPane } from './components/TerminalPane';
import { TitleBar } from './components/TitleBar';

const FastSearchModal = lazy(() =>
  import('./components/FastSearchModal').then((m) => ({ default: m.FastSearchModal })),
);
const SettingsModal = lazy(() =>
  import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })),
);
const ShortcutPalette = lazy(() =>
  import('./components/ShortcutPalette').then((m) => ({ default: m.ShortcutPalette })),
);
const ThemeEditorDrawer = lazy(() =>
  import('./components/ThemeEditorDrawer').then((m) => ({ default: m.ThemeEditorDrawer })),
);
import { useConfigStore } from './store/config-store';
import { useTabsStore } from './store/tabs-store';
import {
  applyThemeCssVars,
  applyThemePresetToConfig,
  resolveThemeFromConfig,
  useThemeStore,
} from './store/theme-store';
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
  const updateConfig = useConfigStore((s) => s.updateConfig);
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
  const [sprites, setSprites] = useState<LoadedSpritePack[]>([]);
  const [companionAnimation, setCompanionAnimation] = useState<SpriteAnimationName>('idle');
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload | null>(null);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const reactionTimerRef = useRef<number | null>(null);

  const loadSprites = useCallback(() => {
    void window.yot.listSprites().then((loaded) => {
      setSprites(loaded);
    });
  }, []);

  useEffect(() => {
    applyThemeCssVars(document.documentElement, resolvedTheme);
    void window.yot.setWindowAppearance({
      opacity: resolvedTheme.opacity,
      blur: resolvedTheme.blur,
    });
  }, [resolvedTheme]);

  useEffect(() => {
    let active = true;

    void Promise.all([
      window.yot.getConfig(),
      window.yot.listShells(),
      window.yot.getLaunchOptions(),
    ]).then(([snapshot, available, launchOptions]) => {
      if (!active) return;
      applySnapshot(snapshot);
      setShells(available);
      if (useTabsStore.getState().tabs.length === 0) {
        const preferred =
          snapshot.config.general.defaultShell !== 'auto'
            ? snapshot.config.general.defaultShell
            : available[0]?.id;
        createTab(preferred, launchOptions.initialCwd);
      }
      if (launchOptions.openSearch) {
        setFastSearchOpen(true);
      }
    });

    const offUpdateStatus = window.yot.onUpdateStatus((status) => {
      if (active) {
        setUpdateStatus(status);
        setUpdateDismissed(false);
      }
    });

    const spriteTimer = window.setTimeout(() => {
      if (active) {
        loadSprites();
      }
    }, 120);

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
      window.clearTimeout(spriteTimer);
      offConfig();
      offWindowState();
      offUpdateStatus();
      if (reactionTimerRef.current !== null) {
        window.clearTimeout(reactionTimerRef.current);
      }
    };
  }, [applySnapshot, setShells, createTab, loadSprites]);

  const triggerCompanionReaction = useCallback((nextAnim: SpriteAnimationName, force = false) => {
    const reactEnabled = useConfigStore.getState().config.companion.reactToCommands;
    if (!force && !reactEnabled) return;

    if (reactionTimerRef.current !== null) {
      window.clearTimeout(reactionTimerRef.current);
      reactionTimerRef.current = null;
    }

    setCompanionAnimation(nextAnim);

    if (nextAnim === 'typing') {
      reactionTimerRef.current = window.setTimeout(() => {
        setCompanionAnimation('idle');
      }, 650);
    } else if (nextAnim === 'success' || nextAnim === 'error') {
      reactionTimerRef.current = window.setTimeout(() => {
        setCompanionAnimation('idle');
      }, 1400);
    }
  }, []);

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

  const focusActiveTerminal = useCallback(() => {
    requestAnimationFrame(() => {
      const activeTextarea = document.querySelector<HTMLTextAreaElement>(
        '.terminal-pane.is-active .xterm-helper-textarea',
      );
      activeTextarea?.focus();
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && useConfigStore.getState().settingsOpen) {
        event.preventDefault();
        setSettingsOpen(false);
        focusActiveTerminal();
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
    focusActiveTerminal,
  ]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? null;
  const activeSpritePack =
    sprites.find((s) => s.manifest.id === config.companion.characterId) ?? sprites[0] ?? null;

  const shellClasses = [
    'app-shell',
    windowState.isMaximized ? 'window-maximized' : 'window-restored',
    windowState.platform === 'linux' ? 'window-linux' : 'window-windows',
    config.appearance.pixelMode ? 'pixel-mode' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={shellClasses}
      data-testid="app-shell"
      data-theme-id={resolvedTheme.id}
      data-pixel-mode={config.appearance.pixelMode ? 'true' : 'false'}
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
        pixeleratedActive={config.appearance.theme === 'pixelerated'}
        onTogglePixelerated={() => {
          const targetId =
            config.appearance.theme === 'pixelerated' ? BUILTIN_THEMES[0].id : 'pixelerated';
          const targetTheme = getBuiltinThemeById(targetId) ?? BUILTIN_THEMES[0];
          void updateConfig((prev) => applyThemePresetToConfig(prev, targetTheme));
        }}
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
            cwd={tab.cwd}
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
            onCompanionReaction={(reaction) => triggerCompanionReaction(reaction)}
          />
        ))}

        <FallingLeavesOverlay
          enabled={config.appearance.fallingLeaves}
          style={resolvedTheme.fallingLeaves?.style ?? 'mixed'}
        />

        <CrtOverlay
          enabled={config.appearance.crtEffect.enabled}
          scanlineOpacity={config.appearance.crtEffect.scanlineOpacity}
          vignette={config.appearance.crtEffect.vignette}
        />

        <AnimeCompanion
          enabled={config.companion.enabled}
          pack={activeSpritePack}
          animation={companionAnimation}
          position={config.companion.position}
          scale={config.companion.scale}
          opacity={config.companion.opacity}
          onReactionComplete={() => setCompanionAnimation('idle')}
          onHide={() =>
            void updateConfig((prev) => ({
              ...prev,
              companion: { ...prev.companion, enabled: false },
            }))
          }
        />

        <Suspense fallback={null}>
          {editorOpen && (
            <ThemeEditorDrawer
              open={editorOpen}
              resolvedTheme={resolvedTheme}
              onClose={() => {
                setEditorOpen(false);
                focusActiveTerminal();
              }}
            />
          )}
        </Suspense>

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

        {!updateDismissed &&
          updateStatus &&
          (updateStatus.state === 'available' ||
            updateStatus.state === 'downloading' ||
            updateStatus.state === 'downloaded') && (
            <div className="config-error-toast" data-testid="update-toast" role="status">
              <Download size={16} className="toast-icon" />
              <div className="toast-copy">
                <strong>
                  {updateStatus.state === 'downloaded'
                    ? `Yot v${updateStatus.version ?? ''} ready to install`
                    : updateStatus.state === 'downloading'
                      ? `Downloading update (${updateStatus.progress ?? 0}%)`
                      : `Update available: Yot v${updateStatus.version ?? ''}`}
                </strong>
                <span>{updateStatus.message ?? 'A newer release is available on GitHub.'}</span>
              </div>
              {updateStatus.state === 'available' && (
                <button
                  type="button"
                  className="toast-action-btn"
                  onClick={() => void window.yot.downloadUpdate()}
                >
                  Download
                </button>
              )}
              {updateStatus.state === 'downloaded' && (
                <button
                  type="button"
                  className="toast-action-btn"
                  onClick={() => void window.yot.installUpdate()}
                >
                  Restart &amp; Install
                </button>
              )}
              <button
                type="button"
                className="drawer-icon-btn"
                aria-label="Dismiss update notification"
                onClick={() => setUpdateDismissed(true)}
              >
                <X size={13} />
              </button>
            </div>
          )}
      </main>

      <Suspense fallback={null}>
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

        {paletteOpen && (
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
        )}

        {settingsOpen && (
          <SettingsModal
            open={settingsOpen}
            shells={shells}
            sprites={sprites}
            onClose={() => {
              setSettingsOpen(false);
              focusActiveTerminal();
            }}
            onOpenThemeStudio={() => setEditorOpen(true)}
            onRunShortcut={(shortcut) => void handleLaunchShortcut(shortcut)}
            onSpritesChanged={loadSprites}
            onPreviewReaction={(anim) => triggerCompanionReaction(anim, true)}
          />
        )}
      </Suspense>
    </div>
  );
}
