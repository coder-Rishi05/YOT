import { useEffect, useRef, useState } from 'react';
import {
  ClipboardCopy,
  CornerDownRight,
  ExternalLink,
  FileSearch,
  FolderInput,
  FolderOpen,
  RefreshCw,
  X,
} from 'lucide-react';
import type {
  FileSearchAction,
  FileSearchIndexStats,
  FileSearchMatch,
  FileSearchStatResult,
} from '@shared/ipc';

export interface FastSearchModalProps {
  initialQuery?: string;
  defaultAction: FileSearchAction;
  activeTabId?: string;
  onClose: () => void;
  onOpenSearchSettings: () => void;
}

const ACTIONS_ORDER: Array<{ id: FileSearchAction; label: string }> = [
  { id: 'cd-folder', label: 'CD Folder' },
  { id: 'copy-path', label: 'Copy Path' },
  { id: 'insert-path', label: 'Insert Path' },
  { id: 'reveal', label: 'Reveal' },
  { id: 'open-file', label: 'Open File' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function HighlightedFileName({ fileName, indexes }: { fileName: string; indexes: number[] }) {
  if (indexes.length === 0) {
    return <strong>{fileName}</strong>;
  }
  const hitSet = new Set(indexes);
  return (
    <strong>
      {[...fileName].map((ch, idx) =>
        hitSet.has(idx) ? (
          <mark key={idx} className="search-char-hit">
            {ch}
          </mark>
        ) : (
          <span key={idx}>{ch}</span>
        ),
      )}
    </strong>
  );
}

export function FastSearchModal({
  initialQuery = '',
  defaultAction,
  activeTabId,
  onClose,
  onOpenSearchSettings,
}: FastSearchModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [matches, setMatches] = useState<FileSearchMatch[]>([]);
  const [queryMs, setQueryMs] = useState(0);
  const [scopedDir, setScopedDir] = useState<string | null>(null);
  const [stats, setStats] = useState<FileSearchIndexStats | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activeAction, setActiveAction] = useState<FileSearchAction>(defaultAction);
  const [fileStatEntry, setFileStatEntry] = useState<{
    path: string;
    stat: FileSearchStatResult;
  } | null>(null);
  const [rebuilding, setRebuilding] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestSeqRef = useRef(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const seq = requestSeqRef.current + 1;
    requestSeqRef.current = seq;

    void window.yot.searchFiles({ query, limit: 50 }).then((res) => {
      if (requestSeqRef.current !== seq) return;
      setMatches(res.matches);
      setQueryMs(res.queryMs);
      setScopedDir(res.scopedDir);
      setStats(res.stats);
      setSelectedIndex(0);
    });
  }, [query]);

  const safeSelected = Math.min(selectedIndex, Math.max(0, matches.length - 1));
  const selectedMatch = matches[safeSelected] ?? null;
  const fileStat =
    fileStatEntry && selectedMatch && fileStatEntry.path === selectedMatch.fullPath
      ? fileStatEntry.stat
      : null;

  useEffect(() => {
    if (!selectedMatch) {
      return;
    }
    let active = true;
    const targetPath = selectedMatch.fullPath;
    void window.yot.statSearchFile(targetPath).then((st) => {
      if (active && st) {
        setFileStatEntry({ path: targetPath, stat: st });
      }
    });
    return () => {
      active = false;
    };
  }, [selectedMatch]);

  const executeAction = async (action: FileSearchAction, item: FileSearchMatch) => {
    const result = await window.yot.runSearchAction({
      action,
      fullPath: item.fullPath,
      dirPath: item.dirPath,
      activeTabId,
    });
    if (!result.ok) {
      setStatusFeedback(result.error ?? 'Action failed');
      return;
    }
    if (action === 'copy-path') {
      setStatusFeedback(`Copied: ${item.fullPath}`);
      setTimeout(() => onClose(), 220);
      return;
    }
    onClose();
  };

  const handleRebuild = async () => {
    setRebuilding(true);
    try {
      const nextStats = await window.yot.rebuildSearchIndex();
      setStats(nextStats);
      const refreshed = await window.yot.searchFiles({ query, limit: 50 });
      setMatches(refreshed.matches);
      setQueryMs(refreshed.queryMs);
      setSelectedIndex(0);
    } finally {
      setRebuilding(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      data-testid="fast-search-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="fast-search-modal"
        data-testid="fast-search-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Instant File Search"
      >
        <div className="palette-search-row">
          <FileSearch size={16} className="palette-icon" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search files fast... (tip: D:\\Projects> query to scope)"
            aria-label="Search files"
            data-testid="fast-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((i) => Math.min(i + 1, Math.max(0, matches.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Tab') {
                e.preventDefault();
                const idx = ACTIONS_ORDER.findIndex((a) => a.id === activeAction);
                const next =
                  (idx + (e.shiftKey ? -1 : 1) + ACTIONS_ORDER.length) % ACTIONS_ORDER.length;
                setActiveAction(ACTIONS_ORDER[next].id);
              } else if (e.ctrlKey && e.key.toLowerCase() === 'c' && selectedMatch) {
                e.preventDefault();
                void executeAction('copy-path', selectedMatch);
              } else if (e.key === 'Enter' && selectedMatch) {
                e.preventDefault();
                void executeAction(activeAction, selectedMatch);
              }
            }}
          />
          <span className="search-timing-pill" data-testid="fast-search-stats">
            {queryMs.toFixed(1)}ms
            {stats ? ` · ${stats.indexedFiles.toLocaleString()} files` : ''}
          </span>
          <button
            type="button"
            className="drawer-icon-btn"
            data-testid="btn-rebuild-search-index"
            title="Rebuild file index"
            aria-label="Rebuild file index"
            onClick={() => void handleRebuild()}
          >
            <RefreshCw size={13} className={rebuilding || stats?.indexing ? 'spin' : ''} />
          </button>
          <button
            type="button"
            className="drawer-icon-btn"
            data-testid="btn-close-fast-search"
            aria-label="Close Instant Search"
            onClick={onClose}
          >
            <X size={14} />
          </button>
        </div>

        {scopedDir && (
          <div className="search-scope-banner" data-testid="search-scope-banner">
            Scoped to: <code>{scopedDir}</code>
          </div>
        )}

        <div className="fast-search-results" data-testid="fast-search-results">
          {matches.length === 0 ? (
            <div className="palette-empty">
              <span>
                {stats?.indexing
                  ? 'Indexing files in background...'
                  : 'No matching files found in indexed roots.'}
              </span>
              <button
                type="button"
                className="topbar-btn"
                onClick={() => {
                  onClose();
                  onOpenSearchSettings();
                }}
              >
                Configure Search Roots
              </button>
            </div>
          ) : (
            matches.map((item, idx) => (
              <div
                key={item.fullPath}
                role="option"
                aria-selected={idx === safeSelected}
                className={`search-result-row ${idx === safeSelected ? 'is-selected' : ''}`}
                data-testid="fast-search-result"
                data-full-path={item.fullPath}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => void executeAction(activeAction, item)}
              >
                <div className="search-result-main">
                  <HighlightedFileName fileName={item.fileName} indexes={item.nameMatches} />
                  <span className="search-result-path" title={item.fullPath}>
                    {item.fullPath}
                  </span>
                </div>
                {idx === safeSelected && (
                  <div className="search-quick-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      title="Jump (cd) to folder"
                      data-testid="action-cd-folder"
                      onClick={() => void executeAction('cd-folder', item)}
                    >
                      <FolderInput size={12} />
                    </button>
                    <button
                      type="button"
                      title="Copy exact path (Ctrl+C)"
                      data-testid="action-copy-path"
                      onClick={() => void executeAction('copy-path', item)}
                    >
                      <ClipboardCopy size={12} />
                    </button>
                    <button
                      type="button"
                      title="Insert path at terminal prompt"
                      data-testid="action-insert-path"
                      onClick={() => void executeAction('insert-path', item)}
                    >
                      <CornerDownRight size={12} />
                    </button>
                    <button
                      type="button"
                      title="Reveal in File Manager"
                      data-testid="action-reveal"
                      onClick={() => void executeAction('reveal', item)}
                    >
                      <FolderOpen size={12} />
                    </button>
                    <button
                      type="button"
                      title="Open file"
                      data-testid="action-open-file"
                      onClick={() => void executeAction('open-file', item)}
                    >
                      <ExternalLink size={12} />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        <footer className="fast-search-footer">
          <div className="search-action-pills">
            {ACTIONS_ORDER.map((act) => (
              <button
                key={act.id}
                type="button"
                className={activeAction === act.id ? 'is-active' : ''}
                onClick={() => {
                  setActiveAction(act.id);
                  if (selectedMatch) {
                    void executeAction(act.id, selectedMatch);
                  }
                }}
              >
                {act.label}
              </button>
            ))}
          </div>
          <div className="search-meta-right">
            {statusFeedback ? (
              <span className="search-feedback">{statusFeedback}</span>
            ) : fileStat ? (
              <span>
                {formatBytes(fileStat.size)} &middot;{' '}
                {new Date(fileStat.mtimeMs).toLocaleDateString()}
              </span>
            ) : (
              <span>Tab switches action &middot; Enter runs</span>
            )}
          </div>
        </footer>
      </section>
    </div>
  );
}
