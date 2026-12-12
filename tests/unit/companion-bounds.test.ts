import { describe, expect, it } from 'vitest';
import { clampCompanionDragOffset } from '../../src/renderer/utils/companion-bounds';

describe('clampCompanionDragOffset', () => {
  const layout = {
    baseLeft: 800,
    baseTop: 500,
    width: 80,
    height: 100,
    hostWidth: 900,
    hostHeight: 620,
  };

  it('allows dragging at most halfway past the right and bottom edges', () => {
    const clamped = clampCompanionDragOffset(500, 500, layout);
    // Visual left = 800 + x; max visual left = 900 - 40 = 860 => x = 60
    expect(clamped.x).toBe(60);
    // Visual top = 500 + y; max visual top = 620 - 50 = 570 => y = 70
    expect(clamped.y).toBe(70);
  });

  it('allows dragging at most halfway past the left and top edges', () => {
    const clamped = clampCompanionDragOffset(-2000, -2000, layout);
    // Min visual left = -40 => x = -840; min visual top = -50 => y = -550
    expect(clamped.x).toBe(-840);
    expect(clamped.y).toBe(-550);
  });

  it('preserves drag offsets that remain well inside the viewport', () => {
    expect(clampCompanionDragOffset(-120, -80, layout)).toEqual({ x: -120, y: -80 });
  });
});
