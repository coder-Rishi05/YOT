import type { PlatformPaths, PlatformWindowAdapter } from './types';
import { windowsPaths } from './windows/paths';
import { linuxPaths } from './linux/paths';
import { windowsWindowAdapter } from './windows/window';
import { linuxWindowAdapter } from './linux/window';

export function getPlatformPaths(): PlatformPaths {
  return process.platform === 'win32' ? windowsPaths : linuxPaths;
}

export function getPlatformWindow(): PlatformWindowAdapter {
  return process.platform === 'win32' ? windowsWindowAdapter : linuxWindowAdapter;
}
