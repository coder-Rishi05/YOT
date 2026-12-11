import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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

test('finds files fast via Ctrl+Shift+F and /find, returning exact path and cd-ing to folder', async () => {
  const configDir = mkdtempSync(join(tmpdir(), 'yot-e2e-search-cfg-'));
  const workspaceDir = mkdtempSync(join(tmpdir(), 'yot-e2e-search-ws-'));
  const nestedDir = join(workspaceDir, 'packages', 'beacon');
  const targetFile = join(nestedDir, 'SecretBeaconFile.tsx');

  mkdirSync(nestedDir, { recursive: true });
  mkdirSync(join(workspaceDir, 'node_modules', 'hiddenpkg'), { recursive: true });
  writeFileSync(targetFile, 'export const beacon = true;\n', 'utf8');
  writeFileSync(
    join(workspaceDir, 'node_modules', 'hiddenpkg', 'SecretBeaconFile.tsx'),
    '',
    'utf8',
  );

  writeFileSync(
    join(configDir, 'config.jsonc'),
    renderConfigTemplate({
      ...DEFAULT_CONFIG,
      search: {
        ...DEFAULT_CONFIG.search,
        roots: [workspaceDir],
      },
    }),
    'utf8',
  );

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

    // Open Instant File Search via Ctrl+Shift+F
    await window.keyboard.press('Control+Shift+F');
    const modal = window.getByTestId('fast-search-modal');
    await expect(modal).toBeVisible();

    const searchInput = window.getByTestId('fast-search-input');
    await searchInput.fill('SecretBeacon');

    const resultRows = window.getByTestId('fast-search-result');
    await expect(resultRows).toHaveCount(1, { timeout: 10_000 });
    await expect(resultRows.first()).toHaveAttribute('data-full-path', targetFile);

    // Execute cd-folder action (default Enter)
    await searchInput.press('Enter');
    await expect(modal).toBeHidden();

    // Verify shell cwd moved to packages/beacon
    await pane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type('echo YOT_CWD_CHECK');
    await window.keyboard.press('Enter');
    await window.keyboard.type(process.platform === 'win32' ? 'cd' : 'pwd');
    await window.keyboard.press('Enter');

    await window.keyboard.press('Control+f');
    const termSearch = pane.getByTestId('terminal-search-bar');
    const termSearchInput = termSearch.getByLabel('Find in terminal');
    await expect
      .poll(
        async () => {
          await termSearchInput.fill('beacon');
          await termSearchInput.press('Enter');
          return await termSearch.locator('.search-miss').count();
        },
        { timeout: 10_000, intervals: [250] },
      )
      .toBe(0);
    await termSearchInput.press('Escape');

    // Verify /find terminal command opens Instant Find pre-filled
    await pane.locator('.xterm-helper-textarea').focus();
    await window.keyboard.type('/find SecretBeacon');
    await window.keyboard.press('Enter');

    await expect(modal).toBeVisible();
    await expect(searchInput).toHaveValue('SecretBeacon');
    await expect(resultRows.first()).toHaveAttribute('data-full-path', targetFile);
  } finally {
    await electronApp.close();
    rmSync(configDir, { recursive: true, force: true });
    rmSync(workspaceDir, { recursive: true, force: true });
  }
});
