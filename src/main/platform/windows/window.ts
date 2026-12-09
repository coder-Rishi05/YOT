import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron';
import type { WindowAppearanceOptions } from '../../../shared/ipc';
import type { PlatformWindowAdapter } from '../types';
import type { WindowBoundsState } from '../../window/bounds';

export const windowsWindowAdapter: PlatformWindowAdapter = {
  configureAppFlags: () => {
    // No extra command-line switches required on Windows 10/11.
  },

  getSessionType: () => 'windows',

  getBrowserWindowOptions: (bounds: WindowBoundsState): BrowserWindowConstructorOptions => ({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    minWidth: 640,
    minHeight: 420,
    frame: false,
    thickFrame: true,
    roundedCorners: true,
    transparent: false,
    hasShadow: true,
    resizable: true,
    show: false,
    title: 'Yot',
    backgroundColor: '#0b0e14',
  }),

  applyAppearance: (win: BrowserWindow, options: WindowAppearanceOptions) => {
    const clampedOpacity = Math.max(0.3, Math.min(1, options.opacity));
    try {
      win.setOpacity(clampedOpacity);
    } catch {
      // Ignore if OS blocks window opacity call.
    }
    try {
      win.setBackgroundMaterial(options.blur && clampedOpacity < 1 ? 'acrylic' : 'none');
    } catch {
      // Older Windows 10 builds may not support DWM background materials.
    }
  },
};
