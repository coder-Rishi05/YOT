export interface CompanionBoundsLayout {
  baseLeft: number;
  baseTop: number;
  width: number;
  height: number;
  hostWidth: number;
  hostHeight: number;
}

export interface DragOffset {
  x: number;
  y: number;
}

/**
 * Clamps drag translation so the companion can move at most halfway outside
 * any edge of the terminal viewport (at least 50% width and height stay visible).
 */
export function clampCompanionDragOffset(
  rawX: number,
  rawY: number,
  layout: CompanionBoundsLayout,
): DragOffset {
  const halfW = layout.width / 2;
  const halfH = layout.height / 2;

  const minX = -layout.baseLeft - halfW;
  const maxX = layout.hostWidth - layout.baseLeft - halfW;
  const minY = -layout.baseTop - halfH;
  const maxY = layout.hostHeight - layout.baseTop - halfH;

  return {
    x: Math.round(Math.max(minX, Math.min(maxX, rawX))),
    y: Math.round(Math.max(minY, Math.min(maxY, rawY))),
  };
}
