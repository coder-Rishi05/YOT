import { Search } from 'lucide-react';
import type { ShellProfile, WindowState } from '@shared/ipc';

export interface TitleBarProps {
  windowState: WindowState;
  shells: ShellProfile[];
  selectedShellId?: string;
  activeShell: ShellProfile | null;
  onSelectShell: (shellId: string) => void;
  onToggleSearch: () => void;
}

export function TitleBar({
  windowState,
  shells,
  selectedShellId,
  activeShell,
  onSelectShell,
  onToggleSearch,
}: TitleBarProps) {
  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    // Only toggle maximize when double-clicking empty drag space, not interactive controls.
    const target = event.target as HTMLElement;
    if (target.closest('[data-no-drag="true"]')) return;
    void window.yot.windowToggleMaximize();
  };

  return (
    <header
      className={`titlebar ${windowState.isFocused ? 'is-focused' : 'is-blurred'}`}
      data-testid="titlebar"
      onDoubleClick={handleDoubleClick}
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

      <div className="titlebar-center" data-testid="titlebar-drag-region">
        <span className="brand-badge">YOT</span>
        <span className="shell-label" data-testid="active-shell-label">
          {activeShell ? activeShell.label : 'Starting shell...'}
        </span>
      </div>

      <div className="titlebar-right" data-no-drag="true">
        {shells.length > 0 && (
          <label className="shell-picker">
            <select
              aria-label="Shell Profile"
              value={selectedShellId ?? ''}
              onChange={(e) => onSelectShell(e.target.value)}
            >
              {shells.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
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
      </div>
    </header>
  );
}
