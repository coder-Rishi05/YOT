import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { shell } from 'electron';
import type { ShortcutConfig } from '../../../shared/config-schema';
import type { InstalledAppEntry, LaunchShortcutResult } from '../../../shared/ipc';
import { expandHomePath, validateExternalUrl } from '../../shortcuts/sanitize';
import type { PlatformLauncher } from '../types';
import { scanLinuxDesktopApps, stripDesktopFieldCodes } from './desktop';

function spawnDetachedLinux(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: 'ignore',
      shell: false,
    });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

export const linuxLauncher: PlatformLauncher = {
  launch: async (shortcut: ShortcutConfig): Promise<LaunchShortcutResult> => {
    try {
      if (shortcut.kind === 'url') {
        const safeUrl = validateExternalUrl(shortcut.target);
        try {
          await shell.openExternal(safeUrl);
        } catch {
          await spawnDetachedLinux('xdg-open', [safeUrl]);
        }
        return { ok: true };
      }

      if (shortcut.kind === 'folder') {
        const resolved = expandHomePath(shortcut.target);
        if (!existsSync(resolved)) {
          return { ok: false, error: `Folder not found: ${resolved}` };
        }
        await spawnDetachedLinux('xdg-open', [resolved]);
        return { ok: true };
      }

      const expanded = expandHomePath(shortcut.target);
      const tokens =
        shortcut.args && shortcut.args.length > 0
          ? [expanded, ...shortcut.args]
          : stripDesktopFieldCodes(expanded);

      if (tokens.length === 0) {
        return { ok: false, error: 'Shortcut target is empty' };
      }

      const [exe, ...args] = tokens;
      await spawnDetachedLinux(exe, args);
      return { ok: true };
    } catch (error: unknown) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },

  listInstalledApps: async (): Promise<InstalledAppEntry[]> => {
    return scanLinuxDesktopApps();
  },
};
