import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test, expect, _electron as electron } from '@playwright/test';
import { DEFAULT_CONFIG, renderConfigTemplate } from '../../src/shared/config-schema';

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

test('opens Settings via Ctrl+,, persists UI changes, hot-reloads external edits, and handles invalid JSONC safely', async () => {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-e2e-cfg-'));
  const configPath = join(configDir, 'config.jsonc');

  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(configDir),
  });

  try {
    const window = await electronApp.firstWindow();
    const shell = window.getByTestId('app-shell');

    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();
    await expect(shell).toHaveAttribute('data-theme-id', 'hacker-green');

    // Open Settings via Ctrl+,
    await window.keyboard.press('Control+,');
    const modal = window.getByTestId('settings-modal');
    await expect(modal).toBeVisible();
    await expect(window.getByTestId('settings-config-path')).toHaveText(configPath);

    // Switch theme in Settings -> Appearance tab
    await window.getByTestId('settings-tab-appearance').click();
    await window.getByTestId('settings-theme-select').selectOption('retro-amber');
    await expect(shell).toHaveAttribute('data-theme-id', 'retro-amber');

    await window.getByTestId('btn-close-settings').click();
    await expect(modal).toBeHidden();

    // Wait briefly beyond self-write suppression window, then edit config.jsonc externally
    await window.waitForTimeout(550);
    writeFileSync(
      configPath,
      renderConfigTemplate({
        ...DEFAULT_CONFIG,
        appearance: {
          ...DEFAULT_CONFIG.appearance,
          theme: 'nordic-frost',
          fontSize: 17,
        },
      }),
      'utf8',
    );

    await expect(shell).toHaveAttribute('data-theme-id', 'nordic-frost', { timeout: 5000 });

    // Write broken JSONC and verify non-fatal toast appears while last valid theme remains active
    writeFileSync(configPath, '{ "appearance": ', 'utf8');
    await expect(window.getByTestId('config-error-toast')).toBeVisible({ timeout: 5000 });
    await expect(shell).toHaveAttribute('data-theme-id', 'nordic-frost');

    // Active shell stayed running across all config reloads
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
  }
});
