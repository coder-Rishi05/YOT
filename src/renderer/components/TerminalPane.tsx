import { useCallback, useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { WebglAddon } from '@xterm/addon-webgl';
import '@xterm/xterm/css/xterm.css';
import type { ShellProfile } from '@shared/ipc';
import { matchTabShortcut } from '../utils/tab-shortcuts';

export interface TerminalPaneProps {
  tabId: string;
  shellId?: string;
  isActive: boolean;
  searchOpen: boolean;
  restartNonce: number;
  onSearchOpenChange: (tabId: string, open: boolean) => void;
  onShellReady: (tabId: string, shell: ShellProfile) => void;
  onShellExit: (tabId: string, exitCode: number) => void;
  onTitleChange: (tabId: string, title: string) => void;
  onRestart: (tabId: string) => void;
}

export function TerminalPane({
  tabId,
  shellId,
  isActive,
  searchOpen,
  restartNonce,
  onSearchOpenChange,
  onShellReady,
  onShellExit,
  onTitleChange,
  onRestart,
}: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const searchAddonRef = useRef<SearchAddon | null>(null);
  const webglAddonRef = useRef<WebglAddon | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isActiveRef = useRef(isActive);

  const callbacksRef = useRef({
    onSearchOpenChange,
    onShellReady,
    onShellExit,
    onTitleChange,
  });

  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

  useEffect(() => {
    callbacksRef.current = {
      onSearchOpenChange,
      onShellReady,
      onShellExit,
      onTitleChange,
    };
  }, [onSearchOpenChange, onShellReady, onShellExit, onTitleChange]);

  const [searchQuery, setSearchQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matchFound, setMatchFound] = useState<boolean | null>(null);
  const [dimensions, setDimensions] = useState<{ cols: number; rows: number }>({
    cols: 80,
    rows: 24,
  });
  const [exitState, setExitState] = useState<{ exitCode: number } | null>(null);

  const openSearchBar = useCallback(() => {
    callbacksRef.current.onSearchOpenChange(tabId, true);
  }, [tabId]);

  const closeSearchBar = useCallback(() => {
    callbacksRef.current.onSearchOpenChange(tabId, false);
    setMatchFound(null);
    searchAddonRef.current?.clearDecorations();
    terminalRef.current?.focus();
  }, [tabId]);

  useEffect(() => {
    if (!searchOpen || !isActive) return;
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      searchInputRef.current?.select();
    });
    return () => cancelAnimationFrame(raf);
  }, [searchOpen, isActive]);

  // Spawn PTY and initialize terminal instance once per tab lifecycle.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;

    const terminal = new Terminal({
      allowProposedApi: true,
      cursorBlink: true,
      cursorStyle: 'block',
      fontSize: 14,
      lineHeight: 1.2,
      fontFamily: '"JetBrains Mono", "Cascadia Mono", Consolas, "Courier New", monospace',
      scrollback: 10000,
      theme: {
        background: '#0b0e14',
        foreground: '#e6edf3',
        cursor: '#58a6ff',
        selectionBackground: 'rgba(88, 166, 255, 0.3)',
        black: '#1b1f27',
        red: '#ff7b72',
        green: '#3fb950',
        yellow: '#d29922',
        blue: '#58a6ff',
        magenta: '#bc8cff',
        cyan: '#39c5cf',
        white: '#b1bac4',
        brightBlack: '#6e7681',
        brightRed: '#ffa198',
        brightGreen: '#56d364',
        brightYellow: '#e3b341',
        brightBlue: '#79c0ff',
        brightMagenta: '#d2a8ff',
        brightCyan: '#56d4dd',
        brightWhite: '#f0f6fc',
      },
    });

    const fitAddon = new FitAddon();
    const searchAddon = new SearchAddon();
    const unicode11Addon = new Unicode11Addon();
    const webLinksAddon = new WebLinksAddon((_event, uri) => {
      window.open(uri, '_blank', 'noopener,noreferrer');
    });

    terminal.loadAddon(fitAddon);
    terminal.loadAddon(searchAddon);
    terminal.loadAddon(unicode11Addon);
    terminal.loadAddon(webLinksAddon);
    terminal.unicode.activeVersion = '11';

    terminal.open(container);
    fitAddon.fit();

    terminalRef.current = terminal;
    fitAddonRef.current = fitAddon;
    searchAddonRef.current = searchAddon;

    if (isActiveRef.current) {
      terminal.focus();
    }

    terminal.attachCustomKeyEventHandler((event) => {
      if (event.type !== 'keydown') return true;

      // Let global multi-tab shortcuts pass up to window handler.
      if (matchTabShortcut(event)) {
        return false;
      }

      const isCtrl = event.ctrlKey && !event.altKey && !event.metaKey;
      const key = event.key.toLowerCase();

      if (isCtrl && event.shiftKey && key === 'c') {
        const selection = terminal.getSelection();
        if (selection) {
          void navigator.clipboard.writeText(selection);
        }
        return false;
      }

      if (isCtrl && event.shiftKey && key === 'v') {
        void navigator.clipboard.readText().then((text) => {
          if (text) {
            terminal.paste(text);
          }
        });
        return false;
      }

      if (isCtrl && !event.shiftKey && key === 'f') {
        openSearchBar();
        return false;
      }

      return true;
    });

    const dataDisposable = terminal.onData((data) => {
      window.yot.writePty(tabId, data);
    });

    const resizeDisposable = terminal.onResize(({ cols, rows }) => {
      setDimensions({ cols, rows });
      window.yot.resizePty(tabId, cols, rows);
    });

    const titleDisposable = terminal.onTitleChange((nextTitle) => {
      if (!disposed) {
        callbacksRef.current.onTitleChange(tabId, nextTitle);
      }
    });

    const offPtyData = window.yot.onPtyData((event) => {
      if (event.tabId === tabId && !disposed) {
        terminal.write(event.data);
      }
    });

    const offPtyExit = window.yot.onPtyExit((event) => {
      if (event.tabId === tabId && !disposed) {
        setExitState({ exitCode: event.exitCode });
        callbacksRef.current.onShellExit(tabId, event.exitCode);
      }
    });

    let rafId = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (!isActiveRef.current) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!disposed && isActiveRef.current) {
          fitAddon.fit();
        }
      });
    });
    resizeObserver.observe(container);

    const initialFitRaf = requestAnimationFrame(() => {
      if (!disposed) {
        fitAddon.fit();
        setDimensions({ cols: terminal.cols, rows: terminal.rows });
      }
    });

    void window.yot
      .spawnPty({
        tabId,
        shellId,
        cols: terminal.cols,
        rows: terminal.rows,
      })
      .then((result) => {
        if (disposed) {
          void window.yot.killPty(tabId);
          return;
        }
        callbacksRef.current.onShellReady(tabId, result.shell);
      })
      .catch((error: unknown) => {
        if (!disposed) {
          const message = error instanceof Error ? error.message : String(error);
          terminal.writeln(`\r\n\x1b[31mFailed to spawn shell: ${message}\x1b[0m`);
        }
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(initialFitRaf);
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      offPtyData();
      offPtyExit();
      dataDisposable.dispose();
      resizeDisposable.dispose();
      titleDisposable.dispose();
      webglAddonRef.current?.dispose();
      webglAddonRef.current = null;
      terminal.dispose();
      terminalRef.current = null;
      fitAddonRef.current = null;
      searchAddonRef.current = null;
      void window.yot.killPty(tabId);
    };
  }, [tabId, shellId, restartNonce, openSearchBar]);

  // Attach WebGL only for the active tab to prevent Chromium WebGL context exhaustion across 15+ tabs.
  useEffect(() => {
    const terminal = terminalRef.current;
    if (!terminal) return;

    if (!isActive) {
      if (webglAddonRef.current) {
        webglAddonRef.current.dispose();
        webglAddonRef.current = null;
      }
      return;
    }

    if (!webglAddonRef.current) {
      try {
        const addon = new WebglAddon();
        addon.onContextLoss(() => {
          addon.dispose();
          if (webglAddonRef.current === addon) {
            webglAddonRef.current = null;
          }
        });
        terminal.loadAddon(addon);
        webglAddonRef.current = addon;
      } catch {
        webglAddonRef.current = null;
      }
    }

    const raf = requestAnimationFrame(() => {
      fitAddonRef.current?.fit();
      terminal.focus();
    });

    return () => cancelAnimationFrame(raf);
  }, [isActive, restartNonce]);

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const terminal = terminalRef.current;
    if (!terminal) return;
    const selection = terminal.getSelection();
    if (selection) {
      void navigator.clipboard.writeText(selection);
      terminal.clearSelection();
    } else {
      void navigator.clipboard.readText().then((text) => {
        if (text) {
          terminal.paste(text);
        }
      });
    }
    terminal.focus();
  };

  const runSearch = (direction: 'next' | 'prev', query = searchQuery) => {
    const addon = searchAddonRef.current;
    if (!addon || !query) {
      setMatchFound(null);
      return;
    }
    const opts = { caseSensitive, incremental: direction === 'next' };
    const found =
      direction === 'next' ? addon.findNext(query, opts) : addon.findPrevious(query, opts);
    setMatchFound(found);
  };

  return (
    <div
      className={`terminal-pane ${isActive ? 'is-active' : 'is-inactive'}`}
      data-testid={`terminal-pane-${tabId}`}
      data-active={isActive ? 'true' : 'false'}
      data-cols={dimensions.cols}
      data-rows={dimensions.rows}
      aria-hidden={!isActive}
    >
      {searchOpen && isActive && (
        <div className="terminal-search-bar" data-testid="terminal-search-bar">
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            placeholder="Find in terminal..."
            aria-label="Find in terminal"
            onChange={(e) => {
              const next = e.target.value;
              setSearchQuery(next);
              runSearch('next', next);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                runSearch(e.shiftKey ? 'prev' : 'next');
              } else if (e.key === 'Escape') {
                e.preventDefault();
                closeSearchBar();
              }
            }}
          />
          <button
            type="button"
            className={caseSensitive ? 'active' : ''}
            title="Match Case"
            onClick={() => setCaseSensitive((v) => !v)}
          >
            Aa
          </button>
          <button
            type="button"
            title="Previous Match (Shift+Enter)"
            onClick={() => runSearch('prev')}
          >
            &uarr;
          </button>
          <button type="button" title="Next Match (Enter)" onClick={() => runSearch('next')}>
            &darr;
          </button>
          {matchFound === false && searchQuery.length > 0 && (
            <span className="search-miss">No match</span>
          )}
          <button type="button" title="Close (Esc)" onClick={closeSearchBar}>
            &times;
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className="terminal-viewport"
        onContextMenu={handleContextMenu}
        onClick={() => terminalRef.current?.focus()}
      />

      {exitState && (
        <div className="terminal-exit-banner" data-testid="terminal-exit-banner">
          <span>Shell exited (code {exitState.exitCode}).</span>
          <button
            type="button"
            onClick={() => {
              setExitState(null);
              onRestart(tabId);
            }}
          >
            Restart Shell
          </button>
        </div>
      )}
    </div>
  );
}
