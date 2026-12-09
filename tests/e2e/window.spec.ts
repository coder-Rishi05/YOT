import { test, expect, _electron as electron } from '@playwright/test';
import { resolve } from 'node:path';

function cleanElectronEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE') {
      env[key] = value;
    }
  }
  return env;
}

test('renders Mac-style traffic lights, toggles maximize, minimizes, and closes cleanly', async () => {
  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(),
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

    // Double-click title bar toggles maximize & restore
    await titlebar.dblclick({ position: { x: 420, y: 18 } });
    await expect(shell).toHaveAttribute('data-maximized', 'true');

    await titlebar.dblclick({ position: { x: 420, y: 18 } });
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
  }
});
