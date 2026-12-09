import { app, type BrowserWindow, type BrowserWindowConstructorOptions } from 'electron';
import type { SessionType, WindowAppearanceOptions } from '../../../shared/ipc';
import type { PlatformWindowAdapter } from '../types';
import type { WindowBoundsState } from '../../window/bounds';

export function detectLinuxSessionType(env: NodeJS.ProcessEnv = process.env): SessionType {
  const session = env.XDG_SESSION_TYPE?.trim().toLowerCase();
  if (session === 'wayland') return 'wayland';
  if (session === 'x11') return 'x11';
  if (env.WAYLAND_DISPLAY && env.WAYLAND_DISPLAY.trim().length > 0) return 'wayland';
  if (env.DISPLAY && env.DISPLAY.trim().length > 0) return 'x11';
  return 'unknown';
}

export const linuxWindowAdapter: PlatformWindowAdapter = {
  configureAppFlags: () => {
    app.commandLine.appendSwitch('ozone-platform-hint', 'auto');
    app.commandLine.appendSwitch('enable-features', 'WaylandWindowDecorations');
  },

  getSessionType: () => detectLinuxSessionType(),

  getBrowserWindowOptions: (bounds: WindowBoundsState): BrowserWindowConstructorOptions => {
    const allowTransparent = process.env.YOT_NO_TRANSPARENT !== '1';
    return {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      minWidth: 640,
      minHeight: 420,
      frame: false,
      transparent: allowTransparent,
      hasShadow: true,
      resizable: true,
      show: false,
      title: 'Yot',
      backgroundColor: allowTransparent ? '#00000000' : '#0b0e14',
    };
  },

  applyAppearance: (win: BrowserWindow, options: WindowAppearanceOptions) => {
    const clampedOpacity = Math.max(0.3, Math.min(1, options.opacity));
    try {
      win.setOpacity(clampedOpacity);
    } catch {
      // Wayland compositors or Xvfb without compositor may ignore setOpacity; CSS fallback handles transparency.
    }
  },
};
