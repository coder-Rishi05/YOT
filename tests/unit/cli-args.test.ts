import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCliArgs } from '../../src/main/cli';

describe('parseCliArgs', () => {
  it('parses directory argument and --search flag in packaged mode', () => {
    const cwd = resolve('/workspace');
    const targetDir = resolve('/workspace/my-project');

    const parsed = parseCliArgs(['Yot.exe', 'my-project', '--search'], cwd, true, {
      exists: (p) => p === targetDir,
      isDirectory: (p) => p === targetDir,
    });

    expect(parsed).toEqual({
      initialCwd: targetDir,
      openSearch: true,
      help: false,
      version: false,
    });
  });

  it('uses parent directory when given an existing file path', () => {
    const cwd = resolve('/workspace');
    const filePath = resolve('/workspace/notes/todo.txt');
    const parentDir = resolve('/workspace/notes');

    const parsed = parseCliArgs(['yot', filePath, '-s'], cwd, true, {
      exists: (p) => p === filePath,
      isDirectory: () => false,
    });

    expect(parsed.initialCwd).toBe(parentDir);
    expect(parsed.openSearch).toBe(true);
  });

  it('ignores electron entry path and Chromium flags in unpackaged mode', () => {
    const cwd = resolve('/repo');
    const parsed = parseCliArgs(
      ['electron', '.', '--benchmark', '--no-sandbox', '--smoke-exit'],
      cwd,
      false,
      {
        exists: () => true,
        isDirectory: () => true,
      },
    );

    expect(parsed).toEqual({
      initialCwd: undefined,
      openSearch: false,
      help: false,
      version: false,
    });
  });

  it('supports --help and --version flags', () => {
    expect(parseCliArgs(['yot', '--help'], process.cwd(), true).help).toBe(true);
    expect(parseCliArgs(['yot', '-v'], process.cwd(), true).version).toBe(true);
  });
});
