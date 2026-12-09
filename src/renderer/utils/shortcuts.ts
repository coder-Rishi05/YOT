import type { ShortcutConfig } from '@shared/config-schema';
import type { KeyboardEventLike } from './tab-shortcuts';

const MODIFIER_KEYS = new Set(['control', 'shift', 'alt', 'meta']);

export function normalizeKeybinding(combo: string): string {
  const parts = combo
    .split('+')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  const hasCtrl = parts.includes('ctrl') || parts.includes('control');
  const hasAlt = parts.includes('alt');
  const hasShift = parts.includes('shift');
  const hasMeta = parts.includes('meta') || parts.includes('super') || parts.includes('cmd');
  const mainKey = parts.find(
    (p) => !['ctrl', 'control', 'alt', 'shift', 'meta', 'super', 'cmd'].includes(p),
  );

  if (!mainKey) return '';

  const normalized: string[] = [];
  if (hasCtrl) normalized.push('Ctrl');
  if (hasAlt) normalized.push('Alt');
  if (hasShift) normalized.push('Shift');
  if (hasMeta) normalized.push('Meta');
  normalized.push(mainKey.length === 1 ? mainKey.toUpperCase() : mainKey);
  return normalized.join('+');
}

export function formatKeyEventCombo(event: KeyboardEventLike): string | null {
  const keyLower = event.key.toLowerCase();
  if (MODIFIER_KEYS.has(keyLower)) {
    return null;
  }
  const parts: string[] = [];
  if (event.ctrlKey) parts.push('Ctrl');
  if (event.altKey) parts.push('Alt');
  if (event.shiftKey) parts.push('Shift');
  if (event.metaKey) parts.push('Meta');

  // Require at least one modifier key for shortcut recording.
  if (parts.length === 0) {
    return null;
  }

  parts.push(keyLower.length === 1 ? keyLower.toUpperCase() : keyLower);
  return parts.join('+');
}

export function matchUserShortcut(
  event: KeyboardEventLike,
  shortcuts: ShortcutConfig[],
): ShortcutConfig | null {
  const pressed = formatKeyEventCombo(event);
  if (!pressed) return null;

  for (const shortcut of shortcuts) {
    if (!shortcut.keybinding) continue;
    if (normalizeKeybinding(shortcut.keybinding) === pressed) {
      return shortcut;
    }
  }
  return null;
}

export function matchAliasShortcut(
  lineBuffer: string,
  shortcuts: ShortcutConfig[],
): ShortcutConfig | null {
  const trimmed = lineBuffer.trim();
  if (!trimmed) return null;
  return (
    shortcuts.find((s) => s.alias && s.alias.trim().length > 0 && s.alias.trim() === trimmed) ??
    null
  );
}
