import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  parseConfigText,
  renderConfigTemplate,
} from '../../src/shared/config-schema';
import { ConfigService } from '../../src/main/config/config-service';
import {
  resolveWindowsConfigDir,
  resolveWindowsConfigFile,
} from '../../src/main/platform/windows/paths';
import { resolveLinuxConfigDir, resolveLinuxConfigFile } from '../../src/main/platform/linux/paths';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'yot-config-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('config-schema', () => {
  it('parses JSONC with comments and trailing commas while applying defaults', () => {
    const raw = `{
      // User comment
      "general": {
        "scrollback": 25000,
      },
      "appearance": {
        "theme": "tokyo-neon",
        "fontSize": 16,
      },
    }`;

    const result = parseConfigText(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.general.scrollback).toBe(25000);
      expect(result.config.appearance.theme).toBe('tokyo-neon');
      expect(result.config.appearance.fontSize).toBe(16);
      expect(result.config.window.opacity).toBe(DEFAULT_CONFIG.window.opacity);
      expect(result.config.search.hotkey).toBe('Ctrl+Shift+F');
    }
  });

  it('rejects malformed JSONC and out-of-range values with clear errors', () => {
    const syntax = parseConfigText('{ "general": ');
    expect(syntax.ok).toBe(false);

    const outOfRange = parseConfigText('{ "general": { "scrollback": 5 } }');
    expect(outOfRange.ok).toBe(false);
    if (!outOfRange.ok) {
      expect(outOfRange.error).toContain('general.scrollback');
    }
  });
});

describe('OS config path resolution', () => {
  it('resolves Windows %APPDATA%\\Yot\\config.jsonc and .json fallback', () => {
    expect(resolveWindowsConfigDir({ APPDATA: 'C:\\Users\\Dev\\AppData\\Roaming' })).toBe(
      join('C:\\Users\\Dev\\AppData\\Roaming', 'Yot'),
    );
    expect(
      resolveWindowsConfigFile({ APPDATA: 'C:\\Roaming' }, 'C:\\Users\\Dev', (p) =>
        p.endsWith('config.json'),
      ),
    ).toBe(join('C:\\Roaming', 'Yot', 'config.json'));
  });

  it('resolves Linux XDG_CONFIG_HOME/yot/config.jsonc and ~/.config fallback', () => {
    expect(resolveLinuxConfigDir({ XDG_CONFIG_HOME: '/home/dev/.cfg' }, '/home/dev')).toBe(
      join('/home/dev/.cfg', 'yot'),
    );
    expect(resolveLinuxConfigDir({}, '/home/dev')).toBe(join('/home/dev', '.config', 'yot'));
    expect(resolveLinuxConfigFile({}, '/home/dev', (p) => p.endsWith('config.json'))).toBe(
      join('/home/dev', '.config', 'yot', 'config.json'),
    );
  });
});

describe('ConfigService', () => {
  it('creates template on first load, saves atomically, and preserves last valid config on error', async () => {
    const dir = makeTempDir();
    const configPath = join(dir, 'config.jsonc');
    const service = new ConfigService(configPath);

    const first = service.load();
    expect(first.error).toBeNull();
    expect(first.config.appearance.theme).toBe('hacker-green');
    expect(readFileSync(configPath, 'utf8')).toContain('// Yot Terminal Configuration');

    const saved = service.save({
      ...first.config,
      appearance: { ...first.config.appearance, theme: 'retro-amber', fontSize: 18 },
    });
    expect(saved.error).toBeNull();
    expect(saved.config.appearance.theme).toBe('retro-amber');

    // Simulate broken user edit on disk
    writeFileSync(configPath, '{ invalid jsonc', 'utf8');
    const recovered = service.load();
    expect(recovered.error).not.toBeNull();
    expect(recovered.config.appearance.theme).toBe('retro-amber');

    // Verify chokidar hot-reload fires on external valid edit
    const reloadedPromise = new Promise<string>((resolve) => {
      void service
        .startWatching((snapshot) => {
          if (!snapshot.error) {
            resolve(snapshot.config.appearance.theme);
          }
        })
        .then(() => {
          const nextText = renderConfigTemplate({
            ...saved.config,
            appearance: { ...saved.config.appearance, theme: 'nordic-frost' },
          });
          writeFileSync(configPath, nextText, 'utf8');
        });
    });

    const reloaded = await reloadedPromise;
    expect(reloaded).toBe('nordic-frost');
    await service.stopWatching();
  });
});
