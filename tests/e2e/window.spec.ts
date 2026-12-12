import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, expect, _electron as electron } from '@playwright/test';

function cleanElectronEnv(configDir: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = value;
    }
  }
  env.YOT_CONFIG_DIR = configDir;
  return env;
}

test('renders Mac-style traffic lights, toggles maximize, minimizes, and closes cleanly', async () => {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-e2e-win-'));
  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(configDir),
  });

  try {
    const window = await electronApp.firstWindow();
    const shell = window.getByTestId('app-shell');
    const titlebar = window.getByTestId('titlebar');
    const trafficLights = window.getByTestId('traffic-lights');

    await expect(titlebar).toBeVisible();
    await expect(trafficLights).toBeVisible();
    await expect(window.getByTestId('btn-close')).toBeVisible();
    await expect(window.getByTestId('btn-minimize')).toBeVisible();
    await expect(window.getByTestId('btn-maximize')).toBeVisible();

    // Traffic lights maximize & restore
    await window.getByTestId('btn-maximize').click();
    await expect(shell).toHaveAttribute('data-maximized', 'true');

    await window.getByTestId('btn-maximize').click();
    await expect(shell).toHaveAttribute('data-maximized', 'false');

    // Double-click title bar drag region toggles maximize & restore
    const dragRegion = window.getByTestId('titlebar-drag-region');
    await dragRegion.dblclick();
    await expect(shell).toHaveAttribute('data-maximized', 'true');

    await dragRegion.dblclick();
    await expect(shell).toHaveAttribute('data-maximized', 'false');

    // Minimize button minimizes native BrowserWindow
    await window.getByTestId('btn-minimize').click();
    await expect
      .poll(async () =>
        electronApp.evaluate(({ BrowserWindow }) =>
          BrowserWindow.getAllWindows()[0]?.isMinimized(),
        ),
      )
      .toBe(true);

    // Restore then click close button
    await electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.restore();
    });

    const closedPromise = window.waitForEvent('close');
    await window.getByTestId('btn-close').click();
    await closedPromise;
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
  }
});
