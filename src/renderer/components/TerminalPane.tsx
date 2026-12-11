import { useCallback, useEffect, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { SearchAddon } from '@xterm/addon-search';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { WebLinksAddon } from '@xterm/addon-web-links';
import { WebglAddon } from '@xterm/addon-webgl';
import '@xterm/xterm/css/xterm.css';
import type { ShortcutConfig } from '@shared/config-schema';
import type { ShellProfile } from '@shared/ipc';
import type { ThemeDefinition } from '@shared/themes';
import { toXtermTheme } from '../store/theme-store';
import { extractOsc133ExitCodes } from '@shared/shell-reactions';
import type { SpriteAnimationName } from '@shared/sprites';
import { matchAliasShortcut, matchUserShortcut } from '../utils/shortcuts';
import { matchTabShortcut } from '../utils/tab-shortcuts';

export interface TerminalPaneProps {
  tabId: string;
  shellId?: string;
  cwd?: string;
  theme: ThemeDefinition;
  scrollback: number;
  copyOnSelect: boolean;
  shortcuts: ShortcutConfig[];
  isActive: boolean;
  searchOpen: boolean;
  restartNonce: number;
  onSearchOpenChange: (tabId: string, open: boolean) => void;
  onShellReady: (tabId: string, shell: ShellProfile) => void;
  onShellExit: (tabId: string, exitCode: number) => void;
  onTitleChange: (tabId: string, title: string) => void;
  onRestart: (tabId: string) => void;
  onLaunchShortcut: (shortcut: ShortcutConfig) => void;
  onOpenFastSearch: (initialQuery?: string) => void;
  onCompanionReaction: (reaction: SpriteAnimationName) => void;
}

export function TerminalPane({
  tabId,
  shellId,
  cwd,
  theme,
  scrollback,
  copyOnSelect,
  shortcuts,
  isActive,
  searchOpen,
  restartNonce,
  onSearchOpenChange,
  onShellReady,
  onShellExit,
  onTitleChange,
  onRestart,
  onLaunchShortcut,
  onOpenFastSearch,
  onCompanionReaction,
}: TerminalPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const searchAddonRef = useRef<SearchAddon | null>(null);
  const webglAddonRef = useRef<WebglAddon | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const isActiveRef = useRef(isActive);
  const initialThemeRef = useRef(theme);
  const copyOnSelectRef = useRef(copyOnSelect);
  const initialScrollbackRef = useRef(scrollback);
  const shortcutsRef = useRef(shortcuts);
  const lineBufferRef = useRef('');

  useEffect(() => {
    copyOnSelectRef.current = copyOnSelect;
  }, [copyOnSelect]);

  useEffect(() => {
    shortcutsRef.current = shortcuts;
  }, [shortcuts]);

  const callbacksRef = useRef({
    onSearchOpenChange,
    onShellReady,
    onShellExit,
    onTitleChange,
    onLaunchShortcut,
    onOpenFastSearch,
    onCompanionReaction,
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
      onLaunchShortcut,
      onOpenFastSearch,
      onCompanionReaction,
    };
  }, [
    onSearchOpenChange,
    onShellReady,
    onShellExit,
    onTitleChange,
    onLaunchShortcut,
    onOpenFastSearch,
    onCompanionReaction,
  ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [matchFound, setMatchFound] = useState<boolean | null>(null);
  const [dimensions, setDimensions] = useState<{ cols: number; rows: number }>({
    cols: 80,
    rows: 24,
  });
  const [exitState, setExitState] = useState<{ exitCode: number } | null>(null);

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

    const startTheme = initialThemeRef.current;

    const terminal = new Terminal({
      allowProposedApi: true,
      allowTransparency: startTheme.opacity < 1,
      cursorBlink: startTheme.cursorBlink,
      cursorStyle: startTheme.cursorStyle,
      fontSize: startTheme.fontSize,
      lineHeight: startTheme.lineHeight,
      fontFamily: startTheme.fontFamily,
      scrollback: initialScrollbackRef.current,
      theme: toXtermTheme(startTheme),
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

      // Let global multi-tab and user-defined shortcuts pass up to window handler.
      if (matchTabShortcut(event) || matchUserShortcut(event, shortcutsRef.current)) {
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

      return true;
    });

    const selectionDisposable = terminal.onSelectionChange(() => {
      if (copyOnSelectRef.current && terminal.hasSelection()) {
        const text = terminal.getSelection();
        if (text) {
          void navigator.clipboard.writeText(text);
        }
      }
    });

    const dataDisposable = terminal.onData((data) => {
      if (data === '\r') {
        const line = lineBufferRef.current;
        const trimmedLine = line.trim();
        const typedLen = line.length;
        lineBufferRef.current = '';

        if (trimmedLine === '/find' || trimmedLine.startsWith('/find ')) {
          if (typedLen > 0) {
            window.yot.writePty(tabId, '\b \b'.repeat(typedLen));
          }
          const initialQuery = trimmedLine.slice(5).trim();
          callbacksRef.current.onOpenFastSearch(initialQuery);
          return;
        }

        const matchedAlias = matchAliasShortcut(line, shortcutsRef.current);
        if (matchedAlias) {
          // Erase the typed alias from the shell prompt cleanly without executing it as a command.
          if (typedLen > 0) {
            window.yot.writePty(tabId, '\b \b'.repeat(typedLen));
          }
          callbacksRef.current.onLaunchShortcut(matchedAlias);
          return;
        }
      } else if (data === '\x7f' || data === '\b') {
        lineBufferRef.current = lineBufferRef.current.slice(0, -1);
      } else if (data === '\x03' || data === '\x15' || data.startsWith('\x1b')) {
        lineBufferRef.current = '';
      } else if (data.length === 1 && data >= ' ') {
        lineBufferRef.current += data;
        callbacksRef.current.onCompanionReaction('typing');
      } else if (data.length > 1 && !data.startsWith('\x1b')) {
        lineBufferRef.current += data;
        callbacksRef.current.onCompanionReaction('typing');
      }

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
        const exitCodes = extractOsc133ExitCodes(event.data);
        if (exitCodes.length > 0) {
          const lastCode = exitCodes[exitCodes.length - 1];
          callbacksRef.current.onCompanionReaction(lastCode === 0 ? 'success' : 'error');
        }
        const chunkLen = event.data.length;
        terminal.write(event.data, () => {
          if (!disposed) {
            window.yot.ackPty(tabId, chunkLen);
          }
        });
      }
    });

    const offPtyExit = window.yot.onPtyExit((event) => {
      if (event.tabId === tabId && !disposed) {
        setExitState({ exitCode: event.exitCode });
        callbacksRef.current.onCompanionReaction(event.exitCode === 0 ? 'success' : 'error');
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
        cwd: cwd || undefined,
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
      selectionDisposable.dispose();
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
  }, [tabId, shellId, cwd, restartNonce]);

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

  // Dynamically apply theme, font, scrollback, and cursor updates without restarting the PTY.
  useEffect(() => {
    initialThemeRef.current = theme;
    const terminal = terminalRef.current;
    if (!terminal) return;

    terminal.options.allowTransparency = theme.opacity < 1;
    terminal.options.theme = toXtermTheme(theme);
    terminal.options.fontFamily = theme.fontFamily;
    terminal.options.fontSize = theme.fontSize;
    terminal.options.lineHeight = theme.lineHeight;
    terminal.options.cursorStyle = theme.cursorStyle;
    terminal.options.cursorBlink = theme.cursorBlink;
    terminal.options.scrollback = scrollback;

    webglAddonRef.current?.clearTextureAtlas();
    if (isActiveRef.current) {
      fitAddonRef.current?.fit();
    }
  }, [theme, scrollback]);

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
