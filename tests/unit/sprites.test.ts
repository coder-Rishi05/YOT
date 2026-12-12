import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { SpriteService } from '../../src/main/sprites/sprite-service';
import {
  extractOsc133ExitCodes,
  getShellIntegrationSnippet,
} from '../../src/shared/shell-reactions';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'yot-sprite-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('SpriteService', () => {
  it('loads all 6 built-in CC0 sprite packs and imports/deletes custom PNG sheets', () => {
    const configDir = makeTempDir();
    const builtinDir = join(process.cwd(), 'assets', 'sprites');
    const service = new SpriteService(builtinDir, configDir);

    const builtins = service.listSprites();
    expect(builtins.map((s) => s.manifest.id).sort()).toEqual([
      'bit-neko',
      'cyber-chan',
      'eren-yeager',
      'jason',
      'lucia',
      'retro-bot',
    ]);

    const samplePng = readFileSync(join(builtinDir, 'bit-neko', 'sheet.png')).toString('base64');
    const imported = service.importSprite({
      name: 'Neko Clone',
      sheetBase64: `data:image/png;base64,${samplePng}`,
      cols: 4,
      rows: 4,
      imageWidth: 128,
      imageHeight: 128,
      fps: 10,
    });

    expect(imported.manifest.id).toBe('custom-neko-clone');
    expect(imported.manifest.frameWidth).toBe(32);
    expect(imported.manifest.frameHeight).toBe(32);
    expect(imported.isBuiltin).toBe(false);

    expect(service.listSprites()).toHaveLength(7);
    expect(service.deleteCustomSprite('bit-neko')).toBe(false);
    expect(service.deleteCustomSprite('custom-neko-clone')).toBe(true);
    expect(service.listSprites()).toHaveLength(6);
  });
});

describe('shell-reactions', () => {
  it('extracts OSC 133;D exit codes from PTY chunks', () => {
    const chunk = 'ok output\r\n\x1b]133;D;0\x07PS> \x1b]133;D;127\x1b\\';
    expect(extractOsc133ExitCodes(chunk)).toEqual([0, 127]);
    expect(getShellIntegrationSnippet('pwsh').snippet).toContain('133;D');
    expect(getShellIntegrationSnippet('bash').snippet).toContain('PROMPT_COMMAND');
  });
});
