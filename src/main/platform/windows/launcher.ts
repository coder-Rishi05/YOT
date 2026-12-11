import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { shell } from 'electron';
import type { ShortcutConfig } from '../../../shared/config-schema';
import type { InstalledAppEntry, LaunchShortcutResult } from '../../../shared/ipc';
import { expandHomePath, splitCommandTokens, validateExternalUrl } from '../../shortcuts/sanitize';
import type { PlatformLauncher } from '../types';

function spawnDetachedWindows(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: 'ignore',
      shell: false,
      windowsHide: false,
    });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

function collectStartMenuLinks(dir: string, depth: number, results: InstalledAppEntry[]): void {
  if (depth > 3 || !existsSync(dir)) return;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      collectStartMenuLinks(fullPath, depth + 1, results);
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.lnk')) {
      const name = basename(entry.name, '.lnk');
      if (/uninstall|help|readme/i.test(name)) continue;
      results.push({
        id: fullPath,
        name,
        executable: fullPath,
        args: [],
        description: fullPath,
      });
    }
  }
}

export const windowsLauncher: PlatformLauncher = {
  launch: async (shortcut: ShortcutConfig): Promise<LaunchShortcutResult> => {
    try {
      if (shortcut.kind === 'url') {
        const safeUrl = validateExternalUrl(shortcut.target);
        await shell.openExternal(safeUrl);
        return { ok: true };
      }

      if (shortcut.kind === 'folder') {
        const resolved = expandHomePath(shortcut.target);
        if (!existsSync(resolved)) {
          return { ok: false, error: `Folder not found: ${resolved}` };
        }
        const openError = await shell.openPath(resolved);
        if (openError) {
          await spawnDetachedWindows('explorer.exe', [resolved]);
        }
        return { ok: true };
      }

      const rawTarget = expandHomePath(shortcut.target);
      const tokens =
        shortcut.args && shortcut.args.length > 0
          ? [rawTarget, ...shortcut.args]
          : splitCommandTokens(rawTarget);

      if (tokens.length === 0) {
        return { ok: false, error: 'Shortcut target is empty' };
      }

      const [exe, ...args] = tokens;
      const isExplicitPath = exe.includes('\\') || exe.includes('/') || /^[a-zA-Z]:/.test(exe);
      if (isExplicitPath && !existsSync(exe)) {
        return { ok: false, error: `Target not found: ${exe}` };
      }

      if (existsSync(exe) && exe.toLowerCase().endsWith('.exe')) {
        await spawnDetachedWindows(exe, args);
      } else {
        // Use cmd start for .lnk shortcuts, PATH aliases (e.g. code/wt), or registered apps.
        await spawnDetachedWindows('cmd.exe', ['/d', '/s', '/c', 'start', '""', exe, ...args]);
      }

      return { ok: true };
    } catch (error: unknown) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  },

  listInstalledApps: async (): Promise<InstalledAppEntry[]> => {
    const apps: InstalledAppEntry[] = [];
    const seenNames = new Set<string>();
    const dirs = [
      join(
        process.env.APPDATA ?? join(homedir(), 'AppData', 'Roaming'),
        'Microsoft',
        'Windows',
        'Start Menu',
        'Programs',
      ),
      join(
        process.env.ProgramData ?? 'C:\\ProgramData',
        'Microsoft',
        'Windows',
        'Start Menu',
        'Programs',
      ),
    ];

    const raw: InstalledAppEntry[] = [];
    for (const dir of dirs) {
      collectStartMenuLinks(dir, 0, raw);
    }

    for (const item of raw.sort((a, b) => a.name.localeCompare(b.name))) {
      const key = item.name.toLowerCase();
      if (seenNames.has(key)) continue;
      seenNames.add(key);
      apps.push(item);
    }

    return apps;
  },
};
