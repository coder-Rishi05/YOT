import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { _electron as electron } from '@playwright/test';

function cleanEnv(configDir: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = value;
    }
  }
  env.YOT_CONFIG_DIR = configDir;
  return env;
}

async function getTotalWorkingSetMb(
  app: Awaited<ReturnType<typeof electron.launch>>,
): Promise<{ totalMb: number; processCount: number }> {
  const metrics = await app.evaluate(({ app: electronApp }) => electronApp.getAppMetrics());
  const totalKb = metrics.reduce((sum, proc) => sum + proc.memory.workingSetSize, 0);
  return {
    totalMb: Math.round((totalKb / 1024) * 10) / 10,
    processCount: metrics.length,
  };
}

async function main(): Promise<void> {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-bench-pty-'));
  writeFileSync(
    join(configDir, 'config.jsonc'),
    JSON.stringify(
      {
        version: 1,
        general: {
          scrollback: 100_000,
        },
        companion: {
          enabled: true,
        },
        search: {
          roots: [configDir],
        },
      },
      null,
      2,
    ),
    'utf8',
  );

  const floodScriptPath = join(configDir, 'flood-100k.mjs');
  writeFileSync(
    floodScriptPath,
    [
      'let batch = "";',
      'for (let i = 0; i < 100000; i += 1) {',
      '  batch += `\\x1b[38;2;51;255;102mYOT_LINE_${i}\\x1b[0m\\n`;',
      '  if (batch.length >= 65536) { process.stdout.write(batch); batch = ""; }',
      '}',
      'if (batch) process.stdout.write(batch);',
      'process.stdout.write("FLOOD_DONE_MARKER\\n");',
    ].join('\n'),
    'utf8',
  );

  const launchStart = performance.now();
  const electronApp = await electron.launch({
    args: [resolve(process.cwd()), '--benchmark'],
    env: cleanEnv(configDir),
  });

  const benchLogs: { readyToShowMs?: number; firstPtyDataMs?: number } = {};
  electronApp.process().stdout?.on('data', (chunk: Buffer) => {
    const text = chunk.toString('utf8');
    const readyMatch = text.match(/\[bench\] ready-to-show:\s*([\d.]+)ms/);
    if (readyMatch) benchLogs.readyToShowMs = Number(readyMatch[1]);
    const ptyMatch = text.match(/\[bench\] first-pty-data:\s*([\d.]+)ms/);
    if (ptyMatch) benchLogs.firstPtyDataMs = Number(ptyMatch[1]);
  });

  try {
    const window = await electronApp.firstWindow();
    await window
      .locator('.tab-item.is-active .tab-status-dot.status-running')
      .waitFor({ state: 'visible', timeout: 15_000 });
    const startupMs = performance.now() - launchStart;

    // Wait briefly for initial idle memory baseline to stabilize, then open 4 extra idle tabs
    await window.waitForTimeout(1000);
    const mem1Tab = await getTotalWorkingSetMb(electronApp);

    for (let i = 0; i < 4; i += 1) {
      await window.keyboard.press('Control+Shift+T');
    }
    await window.waitForTimeout(1500);
    const mem5Tabs = await getTotalWorkingSetMb(electronApp);
    const perTabDeltaMb = Math.round(((mem5Tabs.totalMb - mem1Tab.totalMb) / 4) * 10) / 10;

    // Close the 4 extra tabs so the flood runs on tab 1
    for (let i = 0; i < 4; i += 1) {
      await window.keyboard.press('Control+Shift+W');
    }
    await window.waitForTimeout(300);

    // Flood 100,000 ANSI truecolor lines through the real PTY
    const pane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await pane.locator('.xterm-helper-textarea').focus();

    const floodCmd = `node "${floodScriptPath}"`;

    // Listen for the end-of-flood marker via preload IPC, then verify xterm rendered it into scrollback
    await window.evaluate(() => {
      const w = window as unknown as {
        __yotFloodDone?: Promise<void>;
        yot: { onPtyData: (cb: (ev: { data: string }) => void) => () => void };
      };
      w.__yotFloodDone = new Promise<void>((resolveDone) => {
        const off = w.yot.onPtyData((ev) => {
          if (ev.data.includes('FLOOD_DONE_MARKER')) {
            off();
            resolveDone();
          }
        });
      });
    });

    await window.keyboard.press('Control+f');
    const searchBar = pane.getByTestId('terminal-search-bar');
    const searchInput = searchBar.getByLabel('Find in terminal');
    await searchInput.waitFor({ state: 'visible', timeout: 5_000 });
    await searchInput.fill('FLOOD_DONE_MARKER');

    await pane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type(floodCmd);
    const floodStart = performance.now();
    await window.keyboard.press('Enter');

    await window.evaluate(
      () => (window as unknown as { __yotFloodDone: Promise<void> }).__yotFloodDone,
    );

    while (true) {
      await searchInput.press('Enter');
      const missCount = await searchBar.locator('.search-miss').count();
      if (missCount === 0) break;
      if (performance.now() - floodStart > 30_000) {
        throw new Error('Timed out waiting for 100k line flood to finish');
      }
      await window.waitForTimeout(20);
    }
    const floodMs = performance.now() - floodStart;
    await searchInput.press('Escape');

    // Measure UI frame rate during post-flood interaction
    const fps = await window.evaluate(
      () =>
        new Promise<number>((resolveFps) => {
          let frames = 0;
          const start = performance.now();
          const step = () => {
            frames += 1;
            if (performance.now() - start >= 500) {
              resolveFps(Math.round((frames * 1000) / (performance.now() - start)));
              return;
            }
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }),
    );

    console.log(
      JSON.stringify(
        {
          platform: process.platform,
          readyToShowMs: benchLogs.readyToShowMs ?? null,
          firstPtyDataMs: benchLogs.firstPtyDataMs ?? null,
          playwrightStartupMs: Math.round(startupMs * 10) / 10,
          ansi100kLinesFloodMs: Math.round(floodMs * 10) / 10,
          uiFrameRateFps: fps,
          memory1TabMb: mem1Tab.totalMb,
          memory5TabsMb: mem5Tabs.totalMb,
          memoryPerExtraTabMb: perTabDeltaMb,
        },
        null,
        2,
      ),
    );
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
  }
}

void main();
