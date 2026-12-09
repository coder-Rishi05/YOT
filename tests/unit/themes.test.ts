import { describe, expect, it } from 'vitest';
import { BUILTIN_THEMES, DEFAULT_THEME_ID } from '../../src/shared/themes';
import { createThemeStore, resolveActiveTheme } from '../../src/renderer/store/theme-store';

describe('built-in themes', () => {
  it('provides at least 7 distinct built-in themes including Hacker Green and Dark Black', () => {
    expect(BUILTIN_THEMES.length).toBeGreaterThanOrEqual(7);
    const ids = BUILTIN_THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(BUILTIN_THEMES.length);
    expect(ids).toContain('hacker-green');
    expect(ids).toContain('dark-black');

    for (const theme of BUILTIN_THEMES) {
      expect(theme.opacity).toBeGreaterThanOrEqual(0.3);
      expect(theme.opacity).toBeLessThanOrEqual(1);
      expect(theme.fontSize).toBeGreaterThanOrEqual(10);
      expect(['block', 'underline', 'bar']).toContain(theme.cursorStyle);
      expect(theme.terminal.background).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(theme.terminal.foreground).toMatch(/^#[0-9a-fA-F]{6}$/);
    }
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
