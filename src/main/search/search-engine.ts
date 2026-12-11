import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { rgPath } from '@vscode/ripgrep';
import fuzzysort, { type KeyResult, type SnapshotKey } from 'fuzzysort';
import type { FileSearchIndexStats, FileSearchMatch } from '../../shared/ipc';

export interface IndexedFileEntry {
  fullPath: string;
  searchPath: string;
  dirPath: string;
  fileName: string;
}

export interface ScanOptions {
  excludeGlobs: string[];
  includeHidden: boolean;
  maxFiles: number;
  signal?: AbortSignal;
}

const OS_DEFAULT_EXCLUDES =
  process.platform === 'win32'
    ? [
        '**/Windows/WinSxS/**',
        '**/$Recycle.Bin/**',
        '**/System Volume Information/**',
        '**/AppData/Local/CrashDumps/**',
        '**/AppData/Local/Microsoft/Windows/INetCache/**',
      ]
    : ['/proc/**', '/sys/**', '/dev/**', '/run/**', '**/.cache/**'];

export function resolveRgBinary(): string {
  const unpacked = rgPath.replace('app.asar', 'app.asar.unpacked');
  if (existsSync(unpacked)) {
    return unpacked;
  }
  return rgPath;
}

export function resolveSearchRoots(roots: string[], homeDir: string = homedir()): string[] {
  const seen = new Set<string>();
  const resolved: string[] = [];

  for (const raw of roots) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let expanded = trimmed;
    if (trimmed === '~') {
      expanded = homeDir;
    } else if (trimmed.startsWith('~/') || trimmed.startsWith('~\\')) {
      expanded = join(homeDir, trimmed.slice(2));
    }
    const normalized = resolve(expanded);
    const key = process.platform === 'win32' ? normalized.toLowerCase() : normalized;
    if (seen.has(key) || !existsSync(normalized)) continue;
    seen.add(key);
    resolved.push(normalized);
  }

  return resolved;
}

/**
 * Parses an optional scoped prefix like `D:\Projects> button` or `/etc> hosts`.
 */
export function parseScopedQuery(rawQuery: string): { scopedDir: string | null; filter: string } {
  const gtIndex = rawQuery.indexOf('>');
  if (gtIndex > 0) {
    const candidateDir = rawQuery.slice(0, gtIndex).trim();
    const filter = rawQuery.slice(gtIndex + 1).trim();
    if (candidateDir.length > 0 && (isAbsolute(candidateDir) || candidateDir.startsWith('~'))) {
      const expanded =
        candidateDir === '~'
          ? homedir()
          : candidateDir.startsWith('~/') || candidateDir.startsWith('~\\')
            ? join(homedir(), candidateDir.slice(2))
            : candidateDir;
      if (existsSync(expanded)) {
        return { scopedDir: resolve(expanded), filter };
      }
    }
  }
  return { scopedDir: null, filter: rawQuery.trim() };
}

export function toIndexedEntry(fullPath: string): IndexedFileEntry {
  return {
    fullPath,
    searchPath: fullPath.replace(/\\/g, '/'),
    dirPath: dirname(fullPath),
    fileName: basename(fullPath),
  };
}

function computeCharMask(lower: string): number {
  let mask = 0;
  for (let i = 0; i < lower.length; i += 1) {
    mask |= 1 << (lower.charCodeAt(i) & 31);
  }
  return mask >>> 0;
}

function isSubsequence(haystack: string, needle: string): boolean {
  let pos = 0;
  for (let qi = 0; qi < needle.length; qi += 1) {
    pos = haystack.indexOf(needle[qi], pos);
    if (pos === -1) return false;
    pos += 1;
  }
  return true;
}

export async function scanFilesWithRipgrep(
  roots: string[],
  options: ScanOptions,
): Promise<{ entries: IndexedFileEntry[]; truncated: boolean; elapsedMs: number }> {
  const start = performance.now();
  const rgBin = resolveRgBinary();
  const validRoots = resolveSearchRoots(roots);

  if (validRoots.length === 0) {
    return { entries: [], truncated: false, elapsedMs: 0 };
  }

  const allGlobs = [...OS_DEFAULT_EXCLUDES, ...options.excludeGlobs];
  const entries: IndexedFileEntry[] = [];
  const seen = new Set<string>();
  let truncated = false;

  for (const root of validRoots) {
    if (options.signal?.aborted || entries.length >= options.maxFiles) {
      break;
    }

    const args = ['--files', '--no-ignore', '--no-messages'];
    if (options.includeHidden) {
      args.push('--hidden');
    }
    for (const glob of allGlobs) {
      const trimmed = glob.trim();
      if (trimmed) {
        args.push('-g', `!${trimmed}`);
      }
    }
    args.push(root);

    await new Promise<void>((resolveRoot) => {
      const child = spawn(rgBin, args, {
        stdio: ['ignore', 'pipe', 'ignore'],
        shell: false,
        windowsHide: true,
      });

      let leftover = '';

      const stopChild = () => {
        if (!child.killed) {
          child.kill();
        }
      };

      options.signal?.addEventListener('abort', stopChild, { once: true });

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        if (truncated || options.signal?.aborted) {
          stopChild();
          return;
        }
        const combined = leftover + chunk;
        const lines = combined.split(/\r?\n/);
        leftover = lines.pop() ?? '';

        for (const line of lines) {
          if (!line) continue;
          const fullPath = isAbsolute(line) ? line : join(root, line);
          const dedupKey = process.platform === 'win32' ? fullPath.toLowerCase() : fullPath;
          if (seen.has(dedupKey)) continue;
          seen.add(dedupKey);
          entries.push(toIndexedEntry(fullPath));

          if (entries.length >= options.maxFiles) {
            truncated = true;
            stopChild();
            break;
          }
        }
      });

      child.once('close', () => {
        options.signal?.removeEventListener('abort', stopChild);
        if (leftover && !truncated && !options.signal?.aborted) {
          const fullPath = isAbsolute(leftover) ? leftover : join(root, leftover);
          const dedupKey = process.platform === 'win32' ? fullPath.toLowerCase() : fullPath;
          if (!seen.has(dedupKey)) {
            seen.add(dedupKey);
            entries.push(toIndexedEntry(fullPath));
          }
        }
        resolveRoot();
      });

      child.once('error', () => {
        options.signal?.removeEventListener('abort', stopChild);
        resolveRoot();
      });
    });
  }

  return {
    entries,
    truncated,
    elapsedMs: Math.round(performance.now() - start),
  };
}

export class FileSearchIndex {
  private entries: IndexedFileEntry[] = [];
  private namesLower: string[] = [];
  private pathsLower: string[] = [];
  private nameMasks: Uint32Array = new Uint32Array(0);
  private pathMasks: Uint32Array = new Uint32Array(0);
  private nameSnapshot: SnapshotKey<IndexedFileEntry> | null = null;
  private stats: FileSearchIndexStats = {
    indexedFiles: 0,
    indexing: false,
    lastScanMs: 0,
    roots: [],
    truncated: false,
    error: null,
  };

  setEntries(
    entries: IndexedFileEntry[],
    meta: { roots: string[]; lastScanMs: number; truncated: boolean; error?: string | null },
  ): void {
    const count = entries.length;
    const namesLower = new Array<string>(count);
    const pathsLower = new Array<string>(count);
    const nameMasks = new Uint32Array(count);
    const pathMasks = new Uint32Array(count);

    for (let i = 0; i < count; i += 1) {
      const nl = entries[i].fileName.toLowerCase();
      const pl = entries[i].searchPath.toLowerCase();
      namesLower[i] = nl;
      pathsLower[i] = pl;
      nameMasks[i] = computeCharMask(nl);
      pathMasks[i] = computeCharMask(pl);
    }

    this.entries = entries;
    this.namesLower = namesLower;
    this.pathsLower = pathsLower;
    this.nameMasks = nameMasks;
    this.pathMasks = pathMasks;

    if (count > 0) {
      this.nameSnapshot = fuzzysort.snapshot(entries, { key: 'fileName' });
      // Pre-warm prepared targets once at index time so interactive queries run in < 15ms.
      fuzzysort.go('w', this.nameSnapshot, { limit: 1 });
    } else {
      this.nameSnapshot = null;
    }

    this.stats = {
      indexedFiles: entries.length,
      indexing: false,
      lastScanMs: meta.lastScanMs,
      roots: meta.roots,
      truncated: meta.truncated,
      error: meta.error ?? null,
    };
  }

  setIndexing(indexing: boolean): void {
    this.stats = { ...this.stats, indexing };
  }

  getStats(): FileSearchIndexStats {
    return this.stats;
  }

  query(rawFilter: string, limit = 50): { matches: FileSearchMatch[]; queryMs: number } {
    const start = performance.now();
    const trimmed = rawFilter.trim();

    if (this.entries.length === 0) {
      return { matches: [], queryMs: Math.round((performance.now() - start) * 100) / 100 };
    }

    if (!trimmed) {
      const top = this.entries.slice(0, limit).map((entry) => ({
        fullPath: entry.fullPath,
        dirPath: entry.dirPath,
        fileName: entry.fileName,
        score: 1,
        nameMatches: [],
      }));
      return { matches: top, queryMs: Math.round((performance.now() - start) * 100) / 100 };
    }

    const qNorm = trimmed.replace(/\\/g, '/');
    const qLower = qNorm.toLowerCase();
    const queryMask = computeCharMask(qLower);
    const isPathQuery = qNorm.includes('/');
    const total = this.entries.length;
    const { nameMasks, pathMasks } = this;

    if (isPathQuery) {
      const candidates: IndexedFileEntry[] = [];
      for (let i = 0; i < total; i += 1) {
        if ((pathMasks[i] & queryMask) === queryMask && this.pathsLower[i].includes(qLower)) {
          candidates.push(this.entries[i]);
          if (candidates.length >= 250) break;
        }
      }
      if (candidates.length === 0) {
        for (let i = 0; i < total; i += 1) {
          if (
            (pathMasks[i] & queryMask) === queryMask &&
            isSubsequence(this.pathsLower[i], qLower)
          ) {
            candidates.push(this.entries[i]);
            if (candidates.length >= 250) break;
          }
        }
      }

      const ranked = fuzzysort.go(qNorm, candidates, {
        key: 'searchPath',
        limit,
        threshold: 0.1,
      });

      return {
        matches: ranked.map((res: KeyResult<IndexedFileEntry>) => ({
          fullPath: res.obj.fullPath,
          dirPath: res.obj.dirPath,
          fileName: res.obj.fileName,
          score: Math.min(1, res.score),
          nameMatches: [],
        })),
        queryMs: Math.round((performance.now() - start) * 100) / 100,
      };
    }

    // Single-pass bitmask pre-filter collects exact substring matches and subsequence candidates simultaneously.
    const exactCandidates: IndexedFileEntry[] = [];
    const subseqCandidates: IndexedFileEntry[] = [];
    const pathCandidates: IndexedFileEntry[] = [];
    const checkSubseq = qLower.length >= 2;

    for (let i = 0; i < total; i += 1) {
      if ((nameMasks[i] & queryMask) === queryMask) {
        const name = this.namesLower[i];
        if (name.includes(qLower)) {
          exactCandidates.push(this.entries[i]);
          if (exactCandidates.length >= 250) break;
        } else if (checkSubseq && exactCandidates.length < 50 && subseqCandidates.length <= 1000) {
          if (isSubsequence(name, qLower)) {
            subseqCandidates.push(this.entries[i]);
          }
        }
      } else if (
        exactCandidates.length === 0 &&
        subseqCandidates.length === 0 &&
        pathCandidates.length < 250 &&
        (pathMasks[i] & queryMask) === queryMask &&
        this.pathsLower[i].includes(qLower)
      ) {
        pathCandidates.push(this.entries[i]);
      }
    }

    let ranked: readonly KeyResult<IndexedFileEntry>[];
    if (exactCandidates.length >= 50 || qLower.length === 1 || !this.nameSnapshot) {
      ranked = fuzzysort.go(trimmed, exactCandidates, {
        key: 'fileName',
        limit,
        threshold: 0.1,
      });
    } else if (subseqCandidates.length <= 1000) {
      const merged =
        exactCandidates.length > 0 && subseqCandidates.length > 0
          ? [...exactCandidates, ...subseqCandidates]
          : exactCandidates.length > 0
            ? exactCandidates
            : subseqCandidates;
      ranked = fuzzysort.go(trimmed, merged, {
        key: 'fileName',
        limit,
        threshold: 0.1,
      });
    } else {
      ranked = fuzzysort.go(trimmed, this.nameSnapshot, {
        limit,
        threshold: 0.25,
      });
    }

    if (ranked.length === 0) {
      if (pathCandidates.length === 0) {
        for (let i = 0; i < total; i += 1) {
          if ((pathMasks[i] & queryMask) === queryMask && this.pathsLower[i].includes(qLower)) {
            pathCandidates.push(this.entries[i]);
            if (pathCandidates.length >= 250) break;
          }
        }
      }
      if (pathCandidates.length > 0) {
        const pathRanked = fuzzysort.go(qNorm, pathCandidates, {
          key: 'searchPath',
          limit,
          threshold: 0.1,
        });
        return {
          matches: pathRanked.map((res: KeyResult<IndexedFileEntry>) => ({
            fullPath: res.obj.fullPath,
            dirPath: res.obj.dirPath,
            fileName: res.obj.fileName,
            score: Math.min(1, res.score),
            nameMatches: [],
          })),
          queryMs: Math.round((performance.now() - start) * 100) / 100,
        };
      }
    }

    const matches: FileSearchMatch[] = ranked.map((res: KeyResult<IndexedFileEntry>) => ({
      fullPath: res.obj.fullPath,
      dirPath: res.obj.dirPath,
      fileName: res.obj.fileName,
      score: Math.min(1, res.score),
      nameMatches: [...res.indexes],
    }));

    return {
      matches,
      queryMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }
}
