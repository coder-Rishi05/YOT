import type { PlatformLauncher, PlatformPaths, PlatformWindowAdapter } from './types';
import { windowsPaths } from './windows/paths';
import { linuxPaths } from './linux/paths';
import { windowsWindowAdapter } from './windows/window';
import { linuxWindowAdapter } from './linux/window';
import { windowsLauncher } from './windows/launcher';
import { linuxLauncher } from './linux/launcher';

export function getPlatformPaths(): PlatformPaths {
  return process.platform === 'win32' ? windowsPaths : linuxPaths;
}

export function getPlatformWindow(): PlatformWindowAdapter {
  return process.platform === 'win32' ? windowsWindowAdapter : linuxWindowAdapter;
}

export function getPlatformLauncher(): PlatformLauncher {
  return process.platform === 'win32' ? windowsLauncher : linuxLauncher;
}
