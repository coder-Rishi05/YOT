import { describe, expect, it } from 'vitest';
import { clampWindowBounds, type Rect } from '../../src/main/window/bounds';

const PRIMARY: Rect = { x: 0, y: 0, width: 1920, height: 1040 };
const SECONDARY: Rect = { x: 1920, y: 0, width: 1920, height: 1040 };
const CONSTRAINTS = {
  minWidth: 640,
  minHeight: 420,
  defaultWidth: 1120,
  defaultHeight: 740,
};

describe('clampWindowBounds', () => {
  it('centers default bounds when no saved state exists', () => {
    const result = clampWindowBounds(null, [PRIMARY], PRIMARY, CONSTRAINTS);
    expect(result).toEqual({
      x: 400,
      y: 150,
      width: 1120,
      height: 740,
      isMaximized: false,
    });
  });

  it('preserves valid bounds located on a connected secondary display', () => {
    const result = clampWindowBounds(
      { x: 2100, y: 100, width: 1000, height: 700, isMaximized: true },
      [PRIMARY, SECONDARY],
      PRIMARY,
      CONSTRAINTS,
    );
    expect(result).toEqual({
      x: 2100,
      y: 100,
      width: 1000,
      height: 700,
      isMaximized: true,
    });
  });

  it('recenters on primary display when an external monitor was unplugged', () => {
    const result = clampWindowBounds(
      { x: 2200, y: 120, width: 1000, height: 700, isMaximized: false },
      [PRIMARY],
      PRIMARY,
      CONSTRAINTS,
    );
    expect(result).toEqual({
      x: 460,
      y: 170,
      width: 1000,
      height: 700,
      isMaximized: false,
    });
  });

  it('enforces minimum width and height constraints', () => {
    const result = clampWindowBounds(
      { x: 100, y: 100, width: 200, height: 100, isMaximized: false },
      [PRIMARY],
      PRIMARY,
      CONSTRAINTS,
    );
    expect(result.width).toBe(640);
    expect(result.height).toBe(420);
  });
});
