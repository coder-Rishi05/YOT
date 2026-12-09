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

test('spawns a real shell, echoes marker, searches scrollback, and resizes PTY', async () => {
  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(),
  });

  try {
    const window = await electronApp.firstWindow();
    const pane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await expect(pane).toBeVisible();

    // Wait for active tab shell status to become running
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();

    // Focus active xterm textarea and execute echo command
    const helperTextarea = pane.locator('.xterm-helper-textarea');
    await helperTextarea.focus();
    await window.keyboard.type('echo YOT_OK');
    await window.keyboard.press('Enter');

    // Verify output arrived in xterm buffer using the in-terminal SearchAddon
    await window.keyboard.press('Control+f');
    const searchBar = pane.getByTestId('terminal-search-bar');
    await expect(searchBar).toBeVisible();

    const searchInput = searchBar.getByLabel('Find in terminal');
    await expect
      .poll(
        async () => {
          await searchInput.fill('YOT_OK');
          await searchInput.press('Enter');
          return await searchBar.locator('.search-miss').count();
        },
        { timeout: 10_000, intervals: [250] },
      )
      .toBe(0);

    await searchInput.press('Escape');
    await expect(searchBar).toBeHidden();

    // Verify window resize updates PTY terminal dimensions
    const initialCols = Number(await pane.getAttribute('data-cols'));
    const initialRows = Number(await pane.getAttribute('data-rows'));
    expect(initialCols).toBeGreaterThan(20);
    expect(initialRows).toBeGreaterThan(5);

    await electronApp.evaluate(({ BrowserWindow }) => {
      BrowserWindow.getAllWindows()[0]?.setSize(820, 520);
    });

    await expect
      .poll(async () => {
        const nextCols = Number(await pane.getAttribute('data-cols'));
        const nextRows = Number(await pane.getAttribute('data-rows'));
        return nextCols !== initialCols || nextRows !== initialRows;
      })
      .toBe(true);
  } finally {
    await electronApp.close();
  }
});
