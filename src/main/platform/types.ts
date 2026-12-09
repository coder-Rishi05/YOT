import type { BrowserWindow, BrowserWindowConstructorOptions } from 'electron';
import type {
  InstalledAppEntry,
  LaunchShortcutResult,
  SessionType,
  ShellProfile,
  WindowAppearanceOptions,
} from '../../shared/ipc';
import type { ShortcutConfig } from '../../shared/config-schema';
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

export interface PlatformLauncher {
  launch: (shortcut: ShortcutConfig) => Promise<LaunchShortcutResult>;
  listInstalledApps: () => Promise<InstalledAppEntry[]>;
}
