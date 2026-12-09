import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowBoundsState {
  x?: number;
  y?: number;
  width: number;
  height: number;
  isMaximized: boolean;
}

export interface BoundsConstraints {
  minWidth: number;
  minHeight: number;
  defaultWidth: number;
  defaultHeight: number;
}

const MIN_VISIBLE_PX = 60;

function overlapAmount(aStart: number, aSize: number, bStart: number, bSize: number): number {
  const start = Math.max(aStart, bStart);
  const end = Math.min(aStart + aSize, bStart + bSize);
  return Math.max(0, end - start);
}

/**
 * Ensures saved window bounds fit comfortably on at least one active display.
 * Falls back to centering on the primary display if an external monitor was unplugged.
 */
export function clampWindowBounds(
  saved: Partial<WindowBoundsState> | null | undefined,
  workAreas: Rect[],
  primaryWorkArea: Rect,
  constraints: BoundsConstraints,
): WindowBoundsState {
  const safeAreas = workAreas.length > 0 ? workAreas : [primaryWorkArea];

  const rawWidth =
    typeof saved?.width === 'number' && Number.isFinite(saved.width)
      ? Math.round(saved.width)
      : constraints.defaultWidth;
  const rawHeight =
    typeof saved?.height === 'number' && Number.isFinite(saved.height)
      ? Math.round(saved.height)
      : constraints.defaultHeight;

  const width = Math.max(constraints.minWidth, Math.min(rawWidth, primaryWorkArea.width));
  const height = Math.max(constraints.minHeight, Math.min(rawHeight, primaryWorkArea.height));
  const isMaximized = Boolean(saved?.isMaximized);

  if (
    typeof saved?.x === 'number' &&
    Number.isFinite(saved.x) &&
    typeof saved?.y === 'number' &&
    Number.isFinite(saved.y)
  ) {
    const x = Math.round(saved.x);
    const y = Math.round(saved.y);

    const visibleOnSomeDisplay = safeAreas.some(
      (area) =>
        overlapAmount(x, width, area.x, area.width) >= MIN_VISIBLE_PX &&
        overlapAmount(y, height, area.y, area.height) >= MIN_VISIBLE_PX,
    );

    if (visibleOnSomeDisplay) {
      return { x, y, width, height, isMaximized };
    }
  }

  return {
    x: Math.round(primaryWorkArea.x + Math.max(0, (primaryWorkArea.width - width) / 2)),
    y: Math.round(primaryWorkArea.y + Math.max(0, (primaryWorkArea.height - height) / 2)),
    width,
    height,
    isMaximized,
  };
}

export function loadWindowBounds(
  filePath: string,
  workAreas: Rect[],
  primaryWorkArea: Rect,
  constraints: BoundsConstraints,
): WindowBoundsState {
  try {
    if (!existsSync(filePath)) {
      return clampWindowBounds(null, workAreas, primaryWorkArea, constraints);
    }
    const raw = readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<WindowBoundsState>;
    return clampWindowBounds(parsed, workAreas, primaryWorkArea, constraints);
  } catch {
    return clampWindowBounds(null, workAreas, primaryWorkArea, constraints);
  }
}

export function saveWindowBounds(filePath: string, state: WindowBoundsState): void {
  try {
    mkdirSync(dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.tmp`;
    writeFileSync(tmpPath, JSON.stringify(state, null, 2), 'utf8');
    renameSync(tmpPath, filePath);
  } catch {
    // Best-effort persistence; ignore transient filesystem lock errors on quit.
  }
}
