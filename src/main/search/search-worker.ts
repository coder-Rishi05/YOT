import { parentPort } from 'node:worker_threads';
import {
  FileSearchIndex,
  parseScopedQuery,
  scanFilesWithRipgrep,
  type ScanOptions,
} from './search-engine';

export type WorkerRequest =
  | {
      id: number;
      type: 'rebuild';
      roots: string[];
      options: Omit<ScanOptions, 'signal'>;
    }
  | {
      id: number;
      type: 'query';
      query: string;
      limit: number;
      options: Omit<ScanOptions, 'signal'>;
    }
  | {
      id: number;
      type: 'stats';
    };

const mainIndex = new FileSearchIndex();
let activeScanAbort: AbortController | null = null;
let cachedScopeDir: string | null = null;
const scopedIndex = new FileSearchIndex();
let activeScopeAbort: AbortController | null = null;

if (parentPort) {
  parentPort.on('message', (msg: WorkerRequest) => {
    void handleWorkerMessage(msg);
  });
}

async function handleWorkerMessage(msg: WorkerRequest): Promise<void> {
  if (!parentPort) return;

  if (msg.type === 'stats') {
    parentPort.postMessage({ id: msg.id, ok: true, payload: mainIndex.getStats() });
    return;
  }

  if (msg.type === 'rebuild') {
    activeScanAbort?.abort();
    const controller = new AbortController();
    activeScanAbort = controller;
    mainIndex.setIndexing(true);

    try {
      const result = await scanFilesWithRipgrep(msg.roots, {
        ...msg.options,
        signal: controller.signal,
      });

      if (!controller.signal.aborted) {
        mainIndex.setEntries(result.entries, {
          roots: msg.roots,
          lastScanMs: result.elapsedMs,
          truncated: result.truncated,
        });
      }
      parentPort.postMessage({ id: msg.id, ok: true, payload: mainIndex.getStats() });
    } catch (error: unknown) {
      mainIndex.setEntries([], {
        roots: msg.roots,
        lastScanMs: 0,
        truncated: false,
        error: error instanceof Error ? error.message : String(error),
      });
      parentPort.postMessage({ id: msg.id, ok: true, payload: mainIndex.getStats() });
    }
    return;
  }

  if (msg.type === 'query') {
    const { scopedDir, filter } = parseScopedQuery(msg.query);

    if (scopedDir) {
      if (cachedScopeDir !== scopedDir) {
        activeScopeAbort?.abort();
        const controller = new AbortController();
        activeScopeAbort = controller;
        const scan = await scanFilesWithRipgrep([scopedDir], {
          ...msg.options,
          maxFiles: Math.min(msg.options.maxFiles, 100_000),
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          cachedScopeDir = scopedDir;
          scopedIndex.setEntries(scan.entries, {
            roots: [scopedDir],
            lastScanMs: scan.elapsedMs,
            truncated: scan.truncated,
          });
        }
      }

      const { matches, queryMs } = scopedIndex.query(filter, msg.limit);
      parentPort.postMessage({
        id: msg.id,
        ok: true,
        payload: {
          matches,
          queryMs,
          scopedDir,
          stats: scopedIndex.getStats(),
        },
      });
      return;
    }

    const { matches, queryMs } = mainIndex.query(filter, msg.limit);
    parentPort.postMessage({
      id: msg.id,
      ok: true,
      payload: {
        matches,
        queryMs,
        scopedDir: null,
        stats: mainIndex.getStats(),
      },
    });
  }
}
