import { describe, expect, it } from 'vitest';
import { detectLinuxSessionType } from '../../src/main/platform/linux/window';

describe('detectLinuxSessionType', () => {
  it('detects wayland from XDG_SESSION_TYPE', () => {
    expect(detectLinuxSessionType({ XDG_SESSION_TYPE: 'wayland' })).toBe('wayland');
  });

  it('detects x11 from XDG_SESSION_TYPE', () => {
    expect(detectLinuxSessionType({ XDG_SESSION_TYPE: 'X11' })).toBe('x11');
  });

  it('falls back to WAYLAND_DISPLAY and DISPLAY', () => {
    expect(detectLinuxSessionType({ WAYLAND_DISPLAY: 'wayland-0' })).toBe('wayland');
    expect(detectLinuxSessionType({ DISPLAY: ':0' })).toBe('x11');
    expect(detectLinuxSessionType({})).toBe('unknown');
  });
});
