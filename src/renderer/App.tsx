import { useCallback, useEffect, useState } from 'react';
import type { WindowState } from '@shared/ipc';
import { TerminalPane } from './components/TerminalPane';
import { TitleBar } from './components/TitleBar';
import { useTabsStore } from './store/tabs-store';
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

  const [windowState, setWindowState] = useState<WindowState>(INITIAL_WINDOW_STATE);

  useEffect(() => {
    let active = true;

    void window.yot.listShells().then((available) => {
      if (!active) return;
      setShells(available);
      if (useTabsStore.getState().tabs.length === 0) {
        createTab(available[0]?.id);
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
      offWindowState();
    };
  }, [setShells, createTab]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      const remaining = closeTab(tabId);
      if (remaining === 0) {
        void window.yot.windowClose();
      }
    },
    [closeTab],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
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
        case 'jump-tab':
          jumpToTabIndex(action.index);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [createTab, handleCloseTab, cycleTab, startRename, jumpToTabIndex]);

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
      />

      <main className="terminal-host">
        {tabs.map((tab) => (
          <TerminalPane
            key={tab.id}
            tabId={tab.id}
            shellId={tab.shellId}
            isActive={tab.id === activeTabId}
            searchOpen={tab.searchOpen}
            restartNonce={tab.restartNonce}
            onSearchOpenChange={setTabSearchOpen}
            onShellReady={markTabRunning}
            onShellExit={markTabExited}
            onTitleChange={setAutoTitle}
            onRestart={restartTab}
          />
        ))}
      </main>
    </div>
  );
}
