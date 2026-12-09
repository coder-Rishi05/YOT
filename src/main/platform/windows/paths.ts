import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
import type { ShellProfile } from '../../../shared/ipc';
import type { PlatformPaths } from '../types';

function findInPath(executableName: string): string | null {
  const pathEnv = process.env.PATH ?? '';
  for (const dir of pathEnv.split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, executableName);
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function resolveExecutable(name: string, fallbacks: string[]): string | null {
  const fromPath = findInPath(name);
  if (fromPath) {
    return fromPath;
  }
  for (const candidate of fallbacks) {
    if (candidate && existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function discoverWindowsShells(
  env: NodeJS.ProcessEnv = process.env,
  fileExists: (p: string) => boolean = existsSync,
): ShellProfile[] {
  const systemRoot = env.SystemRoot ?? 'C:\\Windows';
  const programFiles = env.ProgramFiles ?? 'C:\\Program Files';
  const shells: ShellProfile[] = [];

  const pwshCandidates = [
    join(programFiles, 'PowerShell', '7', 'pwsh.exe'),
    join(programFiles, 'PowerShell', '7-preview', 'pwsh.exe'),
  ];
  const pwshPath =
    fileExists === existsSync
      ? resolveExecutable('pwsh.exe', pwshCandidates)
      : (pwshCandidates.find((p) => fileExists(p)) ?? null);
  if (pwshPath) {
    shells.push({
      id: 'pwsh',
      label: 'PowerShell 7',
      executable: pwshPath,
      args: ['-NoLogo'],
    });
  }

  const winPsPath = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  if (fileExists(winPsPath)) {
    shells.push({
      id: 'powershell',
      label: 'Windows PowerShell',
      executable: winPsPath,
      args: ['-NoLogo'],
    });
  }

  const cmdPath = env.ComSpec ?? env.COMSPEC ?? join(systemRoot, 'System32', 'cmd.exe');
  if (fileExists(cmdPath)) {
    shells.push({
      id: 'cmd',
      label: 'Command Prompt',
      executable: cmdPath,
      args: [],
    });
  }

  const wslPath = join(systemRoot, 'System32', 'wsl.exe');
  if (fileExists(wslPath)) {
    shells.push({
      id: 'wsl',
      label: 'WSL',
      executable: wslPath,
      args: [],
    });
  }

  if (shells.length === 0) {
    shells.push({
      id: 'cmd',
      label: 'Command Prompt',
      executable: 'cmd.exe',
      args: [],
    });
  }

  return shells;
}

export const windowsPaths: PlatformPaths = {
  getDefaultCwd: () => homedir(),
  getAvailableShells: () => discoverWindowsShells(),
  getDefaultShell: () => discoverWindowsShells()[0],
};
