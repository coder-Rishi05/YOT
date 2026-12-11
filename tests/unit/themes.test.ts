import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../src/shared/config-schema';
import { BUILTIN_THEMES, DEFAULT_THEME_ID, getBuiltinThemeById } from '../../src/shared/themes';
import {
  applyThemePresetToConfig,
  createThemeStore,
  resolveActiveTheme,
} from '../../src/renderer/store/theme-store';

describe('built-in themes', () => {
  it('provides at least 8 distinct built-in themes including Hacker Green, Dark Black, and Pixelerated', () => {
    expect(BUILTIN_THEMES.length).toBeGreaterThanOrEqual(8);
    const ids = BUILTIN_THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(BUILTIN_THEMES.length);
    expect(ids).toContain('hacker-green');
    expect(ids).toContain('dark-black');
    expect(ids).toContain('pixelerated');

    for (const theme of BUILTIN_THEMES) {
      expect(theme.opacity).toBeGreaterThanOrEqual(0.3);
      expect(theme.opacity).toBeLessThanOrEqual(1);
      expect(theme.fontSize).toBeGreaterThanOrEqual(10);
      expect(['block', 'underline', 'bar']).toContain(theme.cursorStyle);
      expect(theme.terminal.background).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(theme.terminal.foreground).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
  });

  it('activates pixel font, pixel UI mode, CRT, and corner character when applying Pixelerated preset', () => {
    const pix = getBuiltinThemeById('pixelerated');
    expect(pix).toBeDefined();
    const disabledCfg = {
      ...DEFAULT_CONFIG,
      companion: { ...DEFAULT_CONFIG.companion, enabled: false },
    };
    const next = applyThemePresetToConfig(disabledCfg, pix!);
    expect(next.appearance.theme).toBe('pixelerated');
    expect(next.appearance.fontFamily).toContain('VT323');
    expect(next.appearance.pixelMode).toBe(true);
    expect(next.appearance.crtEffect.enabled).toBe(true);
    expect(next.companion.enabled).toBe(true);

    const standard = getBuiltinThemeById('hacker-green')!;
    const reverted = applyThemePresetToConfig(next, standard);
    expect(reverted.appearance.theme).toBe('hacker-green');
    expect(reverted.appearance.pixelMode).toBe(false);
    expect(reverted.appearance.crtEffect.enabled).toBe(false);
  });
});

describe('theme-store', () => {
  it('switches presets, applies live overrides, and saves/deletes custom themes', () => {
    const store = createThemeStore();
    expect(store.getState().activeThemeId).toBe(DEFAULT_THEME_ID);

    store.getState().setTheme('tokyo-neon');
    store.getState().updateOverrides({
      fontSize: 18,
      cursorStyle: 'underline',
      terminal: { cursor: '#ff0000' },
    });

    const merged = resolveActiveTheme(
      store.getState().activeThemeId,
      store.getState().customThemes,
      store.getState().overrides,
    );
    expect(merged.fontSize).toBe(18);
    expect(merged.cursorStyle).toBe('underline');
    expect(merged.terminal.cursor).toBe('#ff0000');

    const saved = store.getState().saveCustomTheme('My Neon');
    expect(saved?.id).toBe('custom-my-neon');
    expect(store.getState().activeThemeId).toBe('custom-my-neon');
    expect(store.getState().overrides).toEqual({});

    store.getState().deleteCustomTheme('custom-my-neon');
    expect(store.getState().activeThemeId).toBe(DEFAULT_THEME_ID);
  });
});
