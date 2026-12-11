import { existsSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export interface CliParseResult {
  initialCwd?: string;
  openSearch: boolean;
  help: boolean;
  version: boolean;
}

export interface CliFsProbe {
  exists: (targetPath: string) => boolean;
  isDirectory: (targetPath: string) => boolean;
}

const DEFAULT_FS_PROBE: CliFsProbe = {
  exists: existsSync,
  isDirectory: (targetPath: string) => {
    try {
      return statSync(targetPath).isDirectory();
    } catch {
      return false;
    }
  },
};

/**
 * Parses Yot CLI arguments (`yot [dir]`, `yot --search`, `--help`, `--version`)
 * while safely ignoring Electron/Chromium runtime flags.
 */
export function parseCliArgs(
  argv: readonly string[],
  cwd: string = process.cwd(),
  isPackaged: boolean = false,
  fsProbe: CliFsProbe = DEFAULT_FS_PROBE,
): CliParseResult {
  const result: CliParseResult = {
    openSearch: false,
    help: false,
    version: false,
  };

  // In unpackaged dev/Playwright runs, argv[1] is the app entry directory (e.g. `.`).
  const startIndex = isPackaged ? 1 : 2;
  const args = argv.slice(startIndex);

  for (const raw of args) {
    if (!raw) continue;

    if (raw === '--search' || raw === '-s') {
      result.openSearch = true;
      continue;
    }

    if (raw === '--help' || raw === '-h') {
      result.help = true;
      continue;
    }

    if (raw === '--version' || raw === '-v') {
      result.version = true;
      continue;
    }

    // Skip Chromium / Electron / Squirrel flags.
    if (raw.startsWith('-')) {
      continue;
    }

    if (!result.initialCwd) {
      const candidate = resolve(cwd, raw);
      if (fsProbe.exists(candidate)) {
        result.initialCwd = fsProbe.isDirectory(candidate) ? candidate : dirname(candidate);
      }
    }
  }

  return result;
}

export const CLI_HELP_TEXT = [
  'Yot — Fast, pixel-art terminal emulator',
  '',
  'Usage:',
  '  yot [dir]           Open Yot in the specified directory',
  '  yot --search        Open Yot directly into Instant File Search',
  '  yot --help          Show this help message',
  '  yot --version       Print version number',
].join('\n');
