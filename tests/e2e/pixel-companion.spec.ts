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

test('toggles pixel mode & CRT scanlines, switches companions, previews reactions, and imports a custom sprite sheet', async () => {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-e2e-companion-'));

  const electronApp = await electron.launch({
    args: [resolve(process.cwd())],
    env: cleanElectronEnv(configDir),
  });

  try {
    const window = await electronApp.firstWindow();
    const shell = window.getByTestId('app-shell');
    const companion = window.getByTestId('anime-companion');

    await expect(companion).toBeVisible();
    await expect(companion).toHaveAttribute('data-character-id', 'bit-neko');

    // Cloud-shaped startup greeting appears above the character
    const cloud = window.getByTestId('companion-greeting-cloud');
    await expect(cloud).toBeVisible();
    await expect(cloud).toContainText('Hi! What building today?');

    // Dragging far past bottom-right edge keeps at least half of the companion visible
    const compBox = await companion.boundingBox();
    const hostBox = await window.locator('.terminal-host').boundingBox();
    if (!compBox || !hostBox) {
      throw new Error('Expected companion and terminal-host bounding boxes');
    }
    const startX = compBox.x + compBox.width / 2;
    const startY = compBox.y + compBox.height / 2;
    await window.mouse.move(startX, startY);
    await window.mouse.down();
    await window.mouse.move(hostBox.x + hostBox.width + 300, hostBox.y + hostBox.height + 300, {
      steps: 8,
    });
    await window.mouse.up();

    const clampedBox = await companion.boundingBox();
    if (!clampedBox) {
      throw new Error('Expected clamped companion bounding box');
    }
    expect(clampedBox.x).toBeLessThanOrEqual(hostBox.x + hostBox.width - clampedBox.width / 2 + 2);
    expect(clampedBox.y).toBeLessThanOrEqual(
      hostBox.y + hostBox.height - clampedBox.height / 2 + 2,
    );

    // Open Settings -> Appearance -> Pixel Mode + CRT Scanlines
    await window.keyboard.press('Control+,');
    await window.getByTestId('settings-tab-appearance').click();
    await window.getByTestId('toggle-pixel-mode').click();
    await window.getByTestId('toggle-crt-effect').click();

    await expect(shell).toHaveAttribute('data-pixel-mode', 'true');
    const crtOverlay = window.getByTestId('crt-overlay');
    await expect(crtOverlay).toBeVisible();
    const crtPointerEvents = await crtOverlay.evaluate((el) => getComputedStyle(el).pointerEvents);
    expect(crtPointerEvents).toBe('none');

    // Switch to Companion tab, switch character, preview reaction, and import custom PNG
    await window.getByTestId('settings-tab-companion').click();
    await expect(window.getByTestId('sprite-picker-grid')).toBeVisible();

    await window.getByTestId('sprite-card-cyber-chan').locator('button').first().click();
    await expect(companion).toHaveAttribute('data-character-id', 'cyber-chan');

    await window.getByTestId('preview-reaction-success').click();
    await expect(companion).toHaveAttribute('data-animation', 'success');

    const samplePngPath = resolve(process.cwd(), 'assets', 'sprites', 'retro-bot', 'sheet.png');
    await window.getByTestId('sprite-import-file').setInputFiles(samplePngPath);
    await window.getByTestId('sprite-import-name').fill('Pixel Buddy');
    await window.getByTestId('btn-import-sprite').click();

    await expect(companion).toHaveAttribute('data-character-id', 'custom-pixel-buddy');
    await expect(window.getByTestId('sprite-card-custom-pixel-buddy')).toBeVisible();
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
  }
});
