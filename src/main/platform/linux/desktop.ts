import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { InstalledAppEntry } from '../../../shared/ipc';
import { splitCommandTokens } from '../../shortcuts/sanitize';

/**
 * Removes freedesktop Exec field codes (%u, %U, %f, %F, %i, %c, %k) and unescapes %%.
 */
export function stripDesktopFieldCodes(execLine: string): string[] {
  const tokens = splitCommandTokens(execLine);
  const cleaned: string[] = [];

  for (const token of tokens) {
    if (/^%[fFuUdDnNickvm]$/.test(token)) {
      continue;
    }
    const stripped = token
      .replace(/%%/g, '%')
      .replace(/%[fFuUdDnNickvm]/g, '')
      .trim();
    if (stripped.length > 0) {
      cleaned.push(stripped);
    }
  }

  return cleaned;
}

/**
 * Parses a single XDG `.desktop` file's `[Desktop Entry]` section.
 */
export function parseDesktopEntry(content: string, filePath: string): InstalledAppEntry | null {
  const lines = content.split(/\r?\n/);
  let inDesktopEntry = false;
  const fields = new Map<string, string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (line.startsWith('[') && line.endsWith(']')) {
      const section = line.slice(1, -1).trim();
      if (section === 'Desktop Entry') {
        inDesktopEntry = true;
        continue;
      }
      if (inDesktopEntry) {
        break;
      }
      continue;
    }

    if (!inDesktopEntry) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    const value = line.slice(eqIndex + 1).trim();
    if (!fields.has(key)) {
      fields.set(key, value);
    }
  }

  if (fields.get('Type') !== 'Application') return null;
  if (fields.get('NoDisplay')?.toLowerCase() === 'true') return null;
  if (fields.get('Hidden')?.toLowerCase() === 'true') return null;

  const name = fields.get('Name');
  const execRaw = fields.get('Exec');
  if (!name || !execRaw) return null;

  const execTokens = stripDesktopFieldCodes(execRaw);
  if (execTokens.length === 0) return null;

  const [executable, ...args] = execTokens;
  const id = basename(filePath, '.desktop');

  return {
    id,
    name,
    executable,
    args,
    description: fields.get('Comment'),
    terminal: fields.get('Terminal')?.toLowerCase() === 'true',
  };
}

export function scanLinuxDesktopApps(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
): InstalledAppEntry[] {
  const dataDirs = (env.XDG_DATA_DIRS ?? '/usr/local/share:/usr/share')
    .split(':')
    .map((d) => d.trim())
    .filter(Boolean)
    .map((d) => join(d, 'applications'));

  const userAppsDir = join(
    env.XDG_DATA_HOME && env.XDG_DATA_HOME.trim().length > 0
      ? env.XDG_DATA_HOME.trim()
      : join(home, '.local', 'share'),
    'applications',
  );

  // User-local .desktop files take precedence over system entries with the same ID.
  const searchDirs = [userAppsDir, ...dataDirs];
  const seenIds = new Set<string>();
  const apps: InstalledAppEntry[] = [];

  for (const dir of searchDirs) {
    if (!existsSync(dir)) continue;
    let files: string[];
    try {
      files = readdirSync(dir);
    } catch {
      continue;
    }

    for (const file of files) {
      if (!file.endsWith('.desktop')) continue;
      const fullPath = join(dir, file);
      const id = basename(file, '.desktop');
      if (seenIds.has(id)) continue;

      try {
        const content = readFileSync(fullPath, 'utf8');
        const parsed = parseDesktopEntry(content, fullPath);
        if (parsed) {
          seenIds.add(id);
          apps.push(parsed);
        }
      } catch {
        // Ignore unreadable .desktop files.
      }
    }
  }

  return apps.sort((a, b) => a.name.localeCompare(b.name));
}
