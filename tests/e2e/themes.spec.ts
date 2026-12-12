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

test('switches built-in themes live and saves a custom theme without restarting PTY', async () => {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-e2e-themes-'));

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

    // Open Theme Studio drawer
    await window.getByTestId('btn-themes').click();
    const drawer = window.getByTestId('theme-editor-drawer');
    await expect(drawer).toBeVisible();

    // Verify all 10 built-in presets exist (including Pixelerated, GTA VI, and Anime Leaf)
    await expect(drawer.locator('.theme-preset-card')).toHaveCount(10);

    // Switch to Tokyo Neon
    await window.getByTestId('theme-preset-tokyo-neon').locator('button').first().click();
    await expect(shell).toHaveAttribute('data-theme-id', 'tokyo-neon');

    const accentColor = await window.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--yot-accent').trim(),
    );
    expect(accentColor.toLowerCase()).toBe('#ff4ecd');

    // Customize cursor style and save as a custom theme
    await window.getByTestId('cursor-style-underline').click();
    await window.getByTestId('input-custom-theme-name').fill('Midnight Yot');
    await window.getByTestId('btn-save-custom-theme').click();

    await expect(shell).toHaveAttribute('data-theme-id', 'custom-midnight-yot');
    await expect(drawer.locator('.theme-preset-card')).toHaveCount(11);

    // Switch to Anime Leaf (activates falling leaves + Eren Yeager) and GTA VI (Lucia)
    await window.getByTestId('theme-preset-anime-leaf').locator('button').first().click();
    await expect(shell).toHaveAttribute('data-theme-id', 'anime-leaf');
    await expect(window.getByTestId('falling-leaves-overlay')).toBeVisible();
    await expect(window.getByTestId('anime-companion')).toHaveAttribute(
      'data-character-id',
      'eren-yeager',
    );

    await window.getByTestId('theme-preset-gta-vi').locator('button').first().click();
    await expect(shell).toHaveAttribute('data-theme-id', 'gta-vi');
    await expect(window.getByTestId('falling-leaves-overlay')).toBeHidden();
    await expect(window.getByTestId('anime-companion')).toHaveAttribute(
      'data-character-id',
      'lucia',
    );

    // Close drawer via its close button, then toggle Pixelerated mode via titlebar button
    await window.getByTestId('btn-close-themes').click();
    await expect(drawer).toBeHidden();

    await window.getByTestId('btn-pixelerated-mode').click();
    await expect(shell).toHaveAttribute('data-theme-id', 'pixelerated');
    await expect(shell).toHaveAttribute('data-pixel-mode', 'true');
    await expect(window.getByTestId('crt-overlay')).toBeVisible();
    await expect(window.getByTestId('anime-companion')).toBeVisible();

    // Active tab remained running the entire time without restart
    await expect(
      window.locator('.tab-item.is-active .tab-status-dot.status-running'),
    ).toBeVisible();
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
  }
});
