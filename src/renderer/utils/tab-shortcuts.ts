export type TabShortcutAction =
  | { type: 'new-tab' }
  | { type: 'close-tab' }
  | { type: 'next-tab' }
  | { type: 'prev-tab' }
  | { type: 'rename-tab' }
  | { type: 'open-settings' }
  | { type: 'open-palette' }
  | { type: 'open-fast-search' }
  | { type: 'find-in-terminal' }
  | { type: 'jump-tab'; index: number };

export interface KeyboardEventLike {
  key: string;
  code?: string;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

/**
 * Matches global multi-tab keyboard shortcuts so both xterm and window handlers stay aligned.
 */
export function matchTabShortcut(event: KeyboardEventLike): TabShortcutAction | null {
  if (!event.ctrlKey || event.altKey || event.metaKey) {
    return null;
  }

  const key = event.key.toLowerCase();

  if (event.shiftKey) {
    if (key === 't') return { type: 'new-tab' };
    if (key === 'w') return { type: 'close-tab' };
    if (key === 'r') return { type: 'rename-tab' };
    if (key === 'f') return { type: 'open-fast-search' };
    if (key === 'tab') return { type: 'prev-tab' };
    return null;
  }

  if (key === ',') {
    return { type: 'open-settings' };
  }

  if (key === 'k') {
    return { type: 'open-palette' };
  }

  if (key === 'p') {
    return { type: 'open-fast-search' };
  }

  if (key === 'f') {
    return { type: 'find-in-terminal' };
  }

  if (key === 'tab') {
    return { type: 'next-tab' };
  }

  if (/^[1-9]$/.test(key)) {
    return { type: 'jump-tab', index: Number(key) - 1 };
  }

  return null;
}
