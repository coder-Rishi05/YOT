import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron';
import type { SessionType, ShellProfile, WindowAppearanceOptions } from '../../shared/ipc';
import type { WindowBoundsState } from '../window/bounds';

export interface PlatformPaths {
  getDefaultCwd: () => string;
  getConfigDir: () => string;
  getConfigFilePath: () => string;
  getAvailableShells: () => ShellProfile[];
  getDefaultShell: () => ShellProfile;
}

export interface PlatformWindowAdapter {
  configureAppFlags: () => void;
  getSessionType: () => SessionType;
  getBrowserWindowOptions: (bounds: WindowBoundsState) => BrowserWindowConstructorOptions;
  applyAppearance: (win: BrowserWindow, options: WindowAppearanceOptions) => void;
}
