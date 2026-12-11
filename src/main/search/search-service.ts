import { stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { Worker } from 'node:worker_threads';
import { clipboard, shell } from 'electron';
import type { YotConfig } from '../../shared/config-schema';
import type {
  FileSearchActionRequest,
  FileSearchActionResult,
  FileSearchIndexStats,
  FileSearchQueryRequest,
  FileSearchQueryResponse,
  FileSearchStatResult,
} from '../../shared/ipc';
import type { PtyManager } from '../pty/pty-manager';
import { resolveSearchRoots } from './search-engine';
import createSearchWorker from './search-worker?nodeWorker';

interface PendingCall<T> {
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

export function quoteForShell(value: string, platform: NodeJS.Platform = process.platform): string {
  if (platform === 'win32') {
    return `"${value.replace(/"/g, '`"')}"`;
  }
  return `'${value.replace(/'/g, "'\\''")}'`;
}

export class SearchService {
  private worker: Worker | null = null;
  private nextId = 1;
  private readonly pending = new Map<number, PendingCall<unknown>>();
  private searchConfig: YotConfig['search'];
  private readonly ptyManager: PtyManager;
  private initialIndexPromise: Promise<FileSearchIndexStats> | null = null;

  constructor(initialConfig: YotConfig['search'], ptyManager: PtyManager) {
    this.searchConfig = initialConfig;
    this.ptyManager = ptyManager;
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = createSearchWorker({});
    worker.on('message', (msg: { id: number; ok: boolean; payload?: unknown; error?: string }) => {
      const pending = this.pending.get(msg.id);
      if (!pending) return;
      this.pending.delete(msg.id);
      if (msg.ok) {
        pending.resolve(msg.payload);
      } else {
        pending.reject(new Error(msg.error ?? 'Worker error'));
      }
    });

    worker.on('error', (err) => {
      for (const [, call] of this.pending) {
        call.reject(err);
      }
      this.pending.clear();
      this.worker = null;
    });

    this.worker = worker;
    return worker;
  }

  private callWorker<T>(message: Record<string, unknown>): Promise<T> {
    const worker = this.ensureWorker();
    const id = this.nextId;
    this.nextId += 1;

    return new Promise<T>((resolveCall, rejectCall) => {
      this.pending.set(id, {
        resolve: resolveCall as (val: unknown) => void,
        reject: rejectCall,
      });
      worker.postMessage({ ...message, id });
    });
  }

  scheduleInitialIndex(delayMs = 500): void {
    setTimeout(() => {
      if (!this.initialIndexPromise) {
        void this.rebuildIndex();
      }
    }, delayMs);
  }

  updateConfig(nextConfig: YotConfig['search']): void {
    const changed = JSON.stringify(this.searchConfig) !== JSON.stringify(nextConfig);
    this.searchConfig = nextConfig;
    if (changed) {
      void this.rebuildIndex();
    }
  }

  async rebuildIndex(extraRoots: string[] = []): Promise<FileSearchIndexStats> {
    const roots = resolveSearchRoots([...this.searchConfig.roots, ...extraRoots]);
    this.initialIndexPromise = this.callWorker<FileSearchIndexStats>({
      type: 'rebuild',
      roots,
      options: {
        excludeGlobs: this.searchConfig.excludeGlobs,
        includeHidden: this.searchConfig.includeHidden,
        maxFiles: this.searchConfig.maxIndexFiles,
      },
    });
    return this.initialIndexPromise;
  }

  async getStats(): Promise<FileSearchIndexStats> {
    if (!this.worker) {
      return {
        indexedFiles: 0,
        indexing: false,
        lastScanMs: 0,
        roots: resolveSearchRoots(this.searchConfig.roots),
        truncated: false,
        error: null,
      };
    }
    return this.callWorker<FileSearchIndexStats>({ type: 'stats' });
  }

  async query(request: FileSearchQueryRequest): Promise<FileSearchQueryResponse> {
    if (!this.initialIndexPromise) {
      await this.rebuildIndex(request.activeCwd ? [request.activeCwd] : []);
    } else {
      const stats = await this.getStats();
      if (stats.indexedFiles === 0 && stats.indexing) {
        await this.initialIndexPromise;
      }
    }

    return this.callWorker<FileSearchQueryResponse>({
      type: 'query',
      query: request.query,
      limit: request.limit ?? 50,
      options: {
        excludeGlobs: this.searchConfig.excludeGlobs,
        includeHidden: this.searchConfig.includeHidden,
        maxFiles: this.searchConfig.maxIndexFiles,
      },
    });
  }

  async statFile(fullPath: string): Promise<FileSearchStatResult | null> {
    try {
      const info = await stat(fullPath);
      return {
        size: info.size,
        mtimeMs: info.mtimeMs,
      };
    } catch {
      return null;
    }
  }

  async runAction(request: FileSearchActionRequest): Promise<FileSearchActionResult> {
    try {
      const targetPath = resolve(request.fullPath);
      const targetDir = resolve(request.dirPath || dirname(targetPath));

      switch (request.action) {
        case 'copy-path':
          clipboard.writeText(targetPath);
          return { ok: true };

        case 'cd-folder':
          if (!request.activeTabId || !this.ptyManager.hasSession(request.activeTabId)) {
            return { ok: false, error: 'No active terminal session to cd into' };
          }
          this.ptyManager.write(request.activeTabId, `cd ${quoteForShell(targetDir)}\r`);
          return { ok: true };

        case 'insert-path':
          if (!request.activeTabId || !this.ptyManager.hasSession(request.activeTabId)) {
            return { ok: false, error: 'No active terminal session to insert path into' };
          }
          this.ptyManager.write(request.activeTabId, `${quoteForShell(targetPath)} `);
          return { ok: true };

        case 'reveal':
          shell.showItemInFolder(targetPath);
          return { ok: true };

        case 'open-file': {
          const err = await shell.openPath(targetPath);
          return err ? { ok: false, error: err } : { ok: true };
        }
      }
    } catch (error: unknown) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  async dispose(): Promise<void> {
    if (!this.worker) return;
    const current = this.worker;
    this.worker = null;
    this.pending.clear();
    await current.terminate();
  }
}
