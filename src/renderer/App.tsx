import { useCallback, useEffect, useState } from 'react';
import type { ShellProfile, WindowState } from '@shared/ipc';
import { TerminalPane } from './components/TerminalPane';
import { TitleBar } from './components/TitleBar';

const INITIAL_WINDOW_STATE: WindowState = {
  isMaximized: false,
  isFocused: true,
  platform: 'win32',
  sessionType: 'windows',
};

export function App() {
  const [shells, setShells] = useState<ShellProfile[]>([]);
  const [shellsReady, setShellsReady] = useState(false);
  const [selectedShellId, setSelectedShellId] = useState<string | undefined>(undefined);
  const [activeShell, setActiveShell] = useState<ShellProfile | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [windowState, setWindowState] = useState<WindowState>(INITIAL_WINDOW_STATE);

  useEffect(() => {
    let active = true;

    void window.yot.listShells().then((available) => {
      if (!active) return;
      setShells(available);
      if (available.length > 0) {
        setSelectedShellId(available[0].id);
      }
      setShellsReady(true);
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
  }, []);

  const handleShellReady = useCallback((shell: ShellProfile) => {
    setActiveShell(shell);
  }, []);

  const handleSelectShell = useCallback((shellId: string) => {
    setSelectedShellId(shellId);
    setSearchOpen(false);
  }, []);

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
        shells={shells}
        selectedShellId={selectedShellId}
        activeShell={activeShell}
        onSelectShell={handleSelectShell}
        onToggleSearch={() => setSearchOpen((open) => !open)}
      />

      <main className="terminal-host">
        {shellsReady && (
          <TerminalPane
            key={selectedShellId ?? 'default'}
            tabId="main-tab"
            shellId={selectedShellId}
            searchOpen={searchOpen}
            onSearchOpenChange={setSearchOpen}
            onShellReady={handleShellReady}
          />
        )}
      </main>
    </div>
  );
}
