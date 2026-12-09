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

test('creates a shortcut in Settings, launches via Ctrl+K palette, and triggers via terminal alias', async () => {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-e2e-shortcuts-'));

  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(configDir),
  });

  try {
    const window = await electronApp.firstWindow();
    const pane = window.locator('[data-testid^="terminal-pane-"][data-active="true"]');
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();

    // Open Settings -> Shortcuts tab
    await window.keyboard.press('Control+,');
    await window.getByTestId('settings-tab-shortcuts').click();

    await window.getByTestId('shortcut-input-label').fill('Echo Shortcut');
    await window.getByTestId('shortcut-input-kind').selectOption('command');
    await window.getByTestId('shortcut-input-target').fill('echo YOT_SHORTCUT_OK');
    await window.getByTestId('shortcut-input-alias').fill('@sayok');
    await window.getByTestId('btn-add-shortcut').click();

    await expect(window.getByTestId('settings-shortcuts-list')).toContainText('Echo Shortcut');
    await window.getByTestId('btn-close-settings').click();

    // Launch via Ctrl+K palette
    await window.keyboard.press('Control+k');
    const palette = window.getByTestId('shortcut-palette');
    await expect(palette).toBeVisible();

    const paletteInput = window.getByTestId('shortcut-palette-input');
    await paletteInput.fill('Echo Shortcut');
    await paletteInput.press('Enter');
    await expect(palette).toBeHidden();

    // Verify shortcut command ran inside terminal
    await window.keyboard.press('Control+f');
    const searchBar = pane.getByTestId('terminal-search-bar');
    await expect(searchBar).toBeVisible();
    const searchInput = searchBar.getByLabel('Find in terminal');
    await expect
      .poll(
        async () => {
          await searchInput.fill('YOT_SHORTCUT_OK');
          await searchInput.press('Enter');
          return await searchBar.locator('.search-miss').count();
        },
        { timeout: 10_000, intervals: [250] },
      )
      .toBe(0);
    await searchInput.press('Escape');

    // Trigger via terminal alias @sayok
    await pane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type('@sayok');
    await window.keyboard.press('Enter');

    await window.keyboard.press('Control+f');
    await expect
      .poll(
        async () => {
          await searchInput.fill('YOT_SHORTCUT_OK');
          await searchInput.press('Enter');
          return await searchBar.locator('.search-miss').count();
        },
        { timeout: 10_000, intervals: [250] },
      )
      .toBe(0);
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
  }
});
