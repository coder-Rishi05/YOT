import type { ITheme } from '@xterm/xterm';
import { create } from 'zustand';
import type { YotConfig } from '@shared/config-schema';
import {
  BUILTIN_THEMES,
  DEFAULT_THEME_ID,
  getBuiltinThemeById,
  mergeThemeWithOverrides,
  type ThemeDefinition,
  type ThemeOverridePatch,
} from '@shared/themes';

export interface ThemeStoreState {
  activeThemeId: string;
  customThemes: ThemeDefinition[];
  overrides: ThemeOverridePatch;
  editorOpen: boolean;

  setTheme: (themeId: string) => void;
  setEditorOpen: (open: boolean) => void;
  toggleEditor: () => void;
  updateOverrides: (patch: ThemeOverridePatch) => void;
  resetOverrides: () => void;
  saveCustomTheme: (name: string) => ThemeDefinition | null;
  deleteCustomTheme: (themeId: string) => void;
}

export function getAllThemes(customThemes: ThemeDefinition[]): ThemeDefinition[] {
  return [...BUILTIN_THEMES, ...customThemes];
}

export function applyThemePresetToConfig(prev: YotConfig, chosen: ThemeDefinition): YotConfig {
  const wasPixelerated = prev.appearance.theme === 'pixelerated';
  const hadThemeLeaves = prev.appearance.theme === 'anime-leaf';
  const nextPixelMode = chosen.pixelMode ?? (wasPixelerated ? false : prev.appearance.pixelMode);
  const nextFallingLeaves = chosen.fallingLeaves
    ? chosen.fallingLeaves.enabled
    : hadThemeLeaves
      ? false
      : prev.appearance.fallingLeaves;
  const nextCrtEffect = chosen.crtEffect
    ? {
        enabled: chosen.crtEffect.enabled,
        scanlineOpacity:
          chosen.crtEffect.scanlineOpacity ?? prev.appearance.crtEffect.scanlineOpacity,
        vignette: chosen.crtEffect.vignette ?? prev.appearance.crtEffect.vignette,
      }
    : wasPixelerated
      ? { ...prev.appearance.crtEffect, enabled: false }
      : prev.appearance.crtEffect;

  const preserveCustomSprite = prev.companion.characterId.startsWith('custom-');
  const nextCompanion = chosen.recommendedCharacterId
    ? {
        ...prev.companion,
        enabled: true,
        characterId: preserveCustomSprite
          ? prev.companion.characterId
          : chosen.recommendedCharacterId,
      }
    : chosen.pixelMode
      ? {
          ...prev.companion,
          enabled: true,
          characterId: prev.companion.characterId || 'retro-bot',
        }
      : prev.companion;

  return {
    ...prev,
    window: {
      ...prev.window,
      opacity: chosen.opacity,
      blur: chosen.blur,
    },
    appearance: {
      ...prev.appearance,
      theme: chosen.id,
      fontFamily: chosen.fontFamily,
      fontSize: chosen.fontSize,
      lineHeight: chosen.lineHeight,
      cursorStyle: chosen.cursorStyle,
      cursorBlink: chosen.cursorBlink,
      pixelMode: nextPixelMode,
      fallingLeaves: nextFallingLeaves,
      crtEffect: nextCrtEffect,
      customOverrides: {},
    },
    companion: nextCompanion,
  };
}

export function resolveActiveTheme(
  activeThemeId: string,
  customThemes: ThemeDefinition[],
  overrides: ThemeOverridePatch,
): ThemeDefinition {
  const base =
    customThemes.find((t) => t.id === activeThemeId) ??
    getBuiltinThemeById(activeThemeId) ??
    BUILTIN_THEMES[0];
  return mergeThemeWithOverrides(base, overrides);
}

export function resolveThemeFromConfig(config: YotConfig): ThemeDefinition {
  const customThemes = config.appearance.customThemes as ThemeDefinition[];
  const base =
    customThemes.find((t) => t.id === config.appearance.theme) ??
    getBuiltinThemeById(config.appearance.theme) ??
    BUILTIN_THEMES[0];

  const baseWithConfig = mergeThemeWithOverrides(base, {
    fontFamily: config.appearance.fontFamily,
    fontSize: config.appearance.fontSize,
    lineHeight: config.appearance.lineHeight,
    cursorStyle: config.appearance.cursorStyle,
    cursorBlink: config.appearance.cursorBlink,
    opacity: config.window.opacity,
    blur: config.window.blur,
  });

  return mergeThemeWithOverrides(
    baseWithConfig,
    config.appearance.customOverrides as ThemeOverridePatch,
  );
}

export function toXtermTheme(theme: ThemeDefinition): ITheme {
  return {
    ...theme.terminal,
  };
}

export function applyThemeCssVars(root: HTMLElement, theme: ThemeDefinition): void {
  root.style.setProperty('--yot-bg', theme.ui.bg);
  root.style.setProperty('--yot-surface', theme.ui.surface);
  root.style.setProperty('--yot-surface-alt', theme.ui.surfaceAlt);
  root.style.setProperty('--yot-border', theme.ui.border);
  root.style.setProperty('--yot-text', theme.ui.text);
  root.style.setProperty('--yot-text-muted', theme.ui.textMuted);
  root.style.setProperty('--yot-accent', theme.ui.accent);
  root.style.setProperty('--yot-terminal-bg', theme.terminal.background);
}

function slugifyThemeName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'custom-theme';
}

export function createThemeStore() {
  return create<ThemeStoreState>((set, get) => ({
    activeThemeId: DEFAULT_THEME_ID,
    customThemes: [],
    overrides: {},
    editorOpen: false,

    setTheme: (themeId) => {
      set({ activeThemeId: themeId, overrides: {} });
    },

    setEditorOpen: (open) => {
      set({ editorOpen: open });
    },

    toggleEditor: () => {
      set((state) => ({ editorOpen: !state.editorOpen }));
    },

    updateOverrides: (patch) => {
      set((state) => ({
        overrides: {
          ...state.overrides,
          ...patch,
          ui: patch.ui ? { ...state.overrides.ui, ...patch.ui } : state.overrides.ui,
          terminal: patch.terminal
            ? { ...state.overrides.terminal, ...patch.terminal }
            : state.overrides.terminal,
        },
      }));
    },

    resetOverrides: () => {
      set({ overrides: {} });
    },

    saveCustomTheme: (name) => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const state = get();
      const resolved = resolveActiveTheme(state.activeThemeId, state.customThemes, state.overrides);
      const baseSlug = `custom-${slugifyThemeName(trimmed)}`;
      let id = baseSlug;
      let counter = 2;
      while (
        BUILTIN_THEMES.some((t) => t.id === id) ||
        state.customThemes.some((t) => t.id === id)
      ) {
        id = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const saved: ThemeDefinition = {
        ...resolved,
        id,
        name: trimmed,
      };

      set({
        customThemes: [...state.customThemes, saved],
        activeThemeId: saved.id,
        overrides: {},
      });
      return saved;
    },

    deleteCustomTheme: (themeId) => {
      set((state) => {
        const nextCustom = state.customThemes.filter((t) => t.id !== themeId);
        const nextActive = state.activeThemeId === themeId ? DEFAULT_THEME_ID : state.activeThemeId;
        return {
          customThemes: nextCustom,
          activeThemeId: nextActive,
          overrides: state.activeThemeId === themeId ? {} : state.overrides,
        };
      });
    },
  }));
}

export const useThemeStore = createThemeStore();
