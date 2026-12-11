import { performance } from 'node:perf_hooks';
import {
  FileSearchIndex,
  scanFilesWithRipgrep,
  toIndexedEntry,
} from '../src/main/search/search-engine.ts';

async function main(): Promise<void> {
  const targetDir = process.argv[2] ?? process.cwd();
  console.log(`Scanning ${targetDir}...`);

  const scan = await scanFilesWithRipgrep([targetDir], {
    excludeGlobs: ['**/node_modules/**', '**/.git/**', '**/target/**'],
    includeHidden: false,
    maxFiles: 250_000,
  });

  console.log(`Scanned ${scan.entries.length} files in ${scan.elapsedMs}ms`);

  // Synthetic 150k benchmark for fuzzy query speed
  const synthetic = Array.from({ length: 150_000 }, (_, i) =>
    toIndexedEntry(`/workspace/pkg-${Math.floor(i / 500)}/src/file_${i}.ts`),
  );
  const index = new FileSearchIndex();
  const snapStart = performance.now();
  index.setEntries(synthetic, {
    roots: ['/workspace'],
    lastScanMs: 0,
    truncated: false,
  });
  const snapMs = performance.now() - snapStart;

  const queries = ['file_149999', 'pkg-42', 'file_10', 'src/file', 'pkg-299'];
  const timings: number[] = [];
  for (let i = 0; i < 50; i += 1) {
    const res = index.query(queries[i % queries.length], 50);
    timings.push(res.queryMs);
  }
  timings.sort((a, b) => a - b);
  const p50 = timings[Math.floor(timings.length * 0.5)];
  const p95 = timings[Math.floor(timings.length * 0.95)];

  console.log(
    `150k snapshot build: ${snapMs.toFixed(1)}ms | 50 queries p50=${p50.toFixed(2)}ms p95=${p95.toFixed(2)}ms`,
  );
}

void main();
