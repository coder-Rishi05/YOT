import type { BrowserWindowConstructorOptions } from 'electron';
import type { SessionType, ShellProfile } from '../../shared/ipc';
import type { WindowBoundsState } from '../window/bounds';

export interface PlatformPaths {
  getDefaultCwd: () => string;
  getAvailableShells: () => ShellProfile[];
  getDefaultShell: () => ShellProfile;
}

export interface PlatformWindowAdapter {
  configureAppFlags: () => void;
  getSessionType: () => SessionType;
  getBrowserWindowOptions: (bounds: WindowBoundsState) => BrowserWindowConstructorOptions;
}
