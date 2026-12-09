import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import type { ShellProfile } from '../../../shared/ipc';
import type { PlatformPaths } from '../types';

const FRIENDLY_LABELS: Record<string, string> = {
  bash: 'Bash',
  zsh: 'Zsh',
  fish: 'Fish',
  sh: 'POSIX sh',
  dash: 'Dash',
};

export function resolveLinuxConfigDir(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
): string {
  if (env.YOT_CONFIG_DIR && env.YOT_CONFIG_DIR.trim().length > 0) {
    return env.YOT_CONFIG_DIR.trim();
  }
  const xdgConfig =
    env.XDG_CONFIG_HOME && env.XDG_CONFIG_HOME.trim().length > 0
      ? env.XDG_CONFIG_HOME.trim()
      : join(home, '.config');
  return join(xdgConfig, 'yot');
}

export function resolveLinuxConfigFile(
  env: NodeJS.ProcessEnv = process.env,
  home: string = homedir(),
  fileExists: (p: string) => boolean = existsSync,
): string {
  const dir = resolveLinuxConfigDir(env, home);
  const jsoncPath = join(dir, 'config.jsonc');
  const jsonPath = join(dir, 'config.json');
  if (!fileExists(jsoncPath) && fileExists(jsonPath)) {
    return jsonPath;
  }
  return jsoncPath;
}

export function parseEtcShells(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));
}

export function discoverLinuxShells(
  env: NodeJS.ProcessEnv = process.env,
  fileExists: (p: string) => boolean = existsSync,
  readFile: (p: string) => string = (p) => readFileSync(p, 'utf8'),
): ShellProfile[] {
  const candidates: string[] = [];
  if (env.SHELL && env.SHELL.trim().length > 0) {
    candidates.push(env.SHELL.trim());
  }

  try {
    if (fileExists('/etc/shells')) {
      candidates.push(...parseEtcShells(readFile('/etc/shells')));
    }
  } catch {
    // Fall back to standard shell paths below if /etc/shells is unreadable.
  }

  candidates.push(
    '/bin/bash',
    '/usr/bin/bash',
    '/bin/zsh',
    '/usr/bin/zsh',
    '/usr/bin/fish',
    '/bin/sh',
  );

  const seenNames = new Set<string>();
  const shells: ShellProfile[] = [];

  for (const executable of candidates) {
    if (!fileExists(executable)) continue;
    const id = basename(executable);
    if (seenNames.has(id)) continue;
    seenNames.add(id);

    shells.push({
      id,
      label: FRIENDLY_LABELS[id] ?? id,
      executable,
      args: id === 'fish' || id === 'zsh' || id === 'bash' ? ['-i'] : [],
    });
  }

  if (shells.length === 0) {
    shells.push({
      id: 'sh',
      label: 'POSIX sh',
      executable: '/bin/sh',
      args: [],
    });
  }

  return shells;
}

export const linuxPaths: PlatformPaths = {
  getDefaultCwd: () => homedir(),
  getConfigDir: () => resolveLinuxConfigDir(),
  getConfigFilePath: () => resolveLinuxConfigFile(),
  getAvailableShells: () => discoverLinuxShells(),
  getDefaultShell: () => discoverLinuxShells()[0],
};
