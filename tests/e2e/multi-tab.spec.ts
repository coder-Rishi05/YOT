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

test('opens 3 isolated tabs, runs commands in each, switches, renames, and closes tabs', async () => {
  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(),
  });

  try {
    const window = await electronApp.firstWindow();
    const tabs = window.locator('.tab-item');
    await expect(tabs).toHaveCount(1);
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();

    // Run marker in Tab 1
    let activePane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await activePane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type('echo TAB_ONE_MARKER');
    await window.keyboard.press('Enter');

    // Open Tab 2 via Ctrl+Shift+T
    await window.keyboard.press('Control+Shift+T');
    await expect(tabs).toHaveCount(2);
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();
    activePane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await activePane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type('echo TAB_TWO_MARKER');
    await window.keyboard.press('Enter');

    // Open Tab 3 via '+' button
    await window.getByTestId('btn-new-tab').click();
    await expect(tabs).toHaveCount(3);
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();
    activePane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await activePane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type('echo TAB_THREE_MARKER');
    await window.keyboard.press('Enter');

    // Jump back to Tab 1 via Ctrl+1 and verify Tab 1 has TAB_ONE_MARKER and NOT TAB_TWO_MARKER
    await window.keyboard.press('Control+1');
    await expect(tabs.nth(0)).toHaveAttribute('data-active', 'true');
    activePane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await activePane.locator('.xterm-helper-textarea').focus();

    await window.keyboard.press('Control+f');
    const searchBar = activePane.getByTestId('terminal-search-bar');
    const searchInput = searchBar.getByLabel('Find in terminal');
    await expect
      .poll(
        async () => {
          await searchInput.fill('TAB_ONE_MARKER');
          await searchInput.press('Enter');
          return await searchBar.locator('.search-miss').count();
        },
        { timeout: 10_000, intervals: [250] },
      )
      .toBe(0);

    await searchInput.fill('TAB_TWO_MARKER');
    await searchInput.press('Enter');
    await expect(searchBar.locator('.search-miss')).toHaveCount(1);
    await searchInput.press('Escape');

    // Rename Tab 1 via Ctrl+Shift+R
    await window.keyboard.press('Control+Shift+R');
    const renameInput = window.getByTestId('tab-rename-input');
    await expect(renameInput).toBeVisible();
    await renameInput.fill('Main Dev');
    await renameInput.press('Enter');
    await expect(tabs.nth(0).locator('.tab-title')).toHaveText('Main Dev');

    // Close Tab 2 using its close button
    await tabs.nth(1).locator('.tab-close-btn').click();
    await expect(tabs).toHaveCount(2);
  } finally {
    await electronApp.close();
  }
});
