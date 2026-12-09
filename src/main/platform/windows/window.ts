import type { BrowserWindowConstructorOptions } from 'electron';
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
};
