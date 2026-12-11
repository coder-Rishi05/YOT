import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FileSearchIndex,
  parseScopedQuery,
  resolveSearchRoots,
  scanFilesWithRipgrep,
  toIndexedEntry,
} from '../../src/main/search/search-engine';
import { quoteForShell } from '../../src/main/search/search-service';

const tempDirs: string[] = [];

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'yot-search-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('search-engine', () => {
  it('scans files with ripgrep, respects excludeGlobs, and returns exact paths', async () => {
    const root = makeTempDir();
    mkdirSync(join(root, 'src', 'components'), { recursive: true });
    mkdirSync(join(root, 'node_modules', 'pkg'), { recursive: true });
    writeFileSync(join(root, 'src', 'components', 'FastFinder.tsx'), 'export {};', 'utf8');
    writeFileSync(join(root, 'README.md'), '# hello', 'utf8');
    writeFileSync(join(root, 'node_modules', 'pkg', 'ignored.js'), 'module.exports = {};', 'utf8');

    const scan = await scanFilesWithRipgrep([root], {
      excludeGlobs: ['**/node_modules/**'],
      includeHidden: false,
      maxFiles: 1000,
    });

    const paths = scan.entries.map((e) => e.fullPath);
    expect(paths).toContain(join(root, 'src', 'components', 'FastFinder.tsx'));
    expect(paths).toContain(join(root, 'README.md'));
    expect(paths.some((p) => p.includes('ignored.js'))).toBe(false);

    const index = new FileSearchIndex();
    index.setEntries(scan.entries, {
      roots: [root],
      lastScanMs: scan.elapsedMs,
      truncated: scan.truncated,
    });

    const result = index.query('FastFinder', 10);
    expect(result.matches[0]?.fullPath).toBe(join(root, 'src', 'components', 'FastFinder.tsx'));
    expect(result.matches[0]?.nameMatches.length).toBeGreaterThan(0);

    // Ensure '_' (bit 31 in 32-bit char mask) matches cleanly without signed/unsigned bitmask mismatch.
    writeFileSync(join(root, 'packaged_beacon_file.txt'), 'ok', 'utf8');
    const scanWithUnderscore = await scanFilesWithRipgrep([root], {
      excludeGlobs: ['**/node_modules/**'],
      includeHidden: false,
      maxFiles: 1000,
    });
    index.setEntries(scanWithUnderscore.entries, {
      roots: [root],
      lastScanMs: scanWithUnderscore.elapsedMs,
      truncated: scanWithUnderscore.truncated,
    });
    const underscoreRes = index.query('packaged_beacon_file', 10);
    expect(underscoreRes.matches[0]?.fileName).toBe('packaged_beacon_file.txt');
  });

  it('parses scoped folder queries when directory exists', () => {
    const dir = makeTempDir();
    expect(parseScopedQuery(`${dir}> config.ts`)).toEqual({
      scopedDir: dir,
      filter: 'config.ts',
    });
    expect(parseScopedQuery('plain query')).toEqual({
      scopedDir: null,
      filter: 'plain query',
    });
    expect(resolveSearchRoots(['~', dir, join(dir, 'missing-subdir')])).toHaveLength(2);
  });

  it('quotes paths safely per OS for cd and insert actions', () => {
    expect(quoteForShell('C:\\My Projects\\app', 'win32')).toBe('"C:\\My Projects\\app"');
    expect(quoteForShell("/home/dev/it's here", 'linux')).toBe("'/home/dev/it'\\''s here'");
  });

  it('queries 150,000 indexed entries in under 30ms per query', () => {
    const entries = Array.from({ length: 150_000 }, (_, i) => {
      const folder = `C:\\workspace\\module-${Math.floor(i / 250)}\\sub-${i % 10}`;
      const name = i === 123_456 ? 'YotTargetBeacon.tsx' : `component_${i}.ts`;
      return toIndexedEntry(`${folder}\\${name}`);
    });

    const index = new FileSearchIndex();
    index.setEntries(entries, {
      roots: ['C:\\workspace'],
      lastScanMs: 100,
      truncated: false,
    });

    // Warm V8 JIT once, then measure steady-state query latency across representative queries.
    index.query('warmup', 1);
    const queries = ['YotTarget', 'component_999', 'module-42/sub-7', 'YTBeacon', 'Beacon'];
    let totalMs = 0;
    let maxMs = 0;
    for (const q of queries) {
      const res = index.query(q, 50);
      totalMs += res.queryMs;
      if (res.queryMs > maxMs) maxMs = res.queryMs;
      if (q === 'YotTarget' || q === 'YTBeacon') {
        expect(res.matches[0]?.fileName).toBe('YotTargetBeacon.tsx');
      }
      if (q === 'module-42/sub-7') {
        expect(res.matches.length).toBeGreaterThan(0);
      }
    }
    const avgMs = totalMs / queries.length;
    expect(avgMs).toBeLessThan(30);
    expect(maxMs).toBeLessThan(75);
  });
});
