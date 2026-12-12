import hackerGreen from '../../assets/themes/hacker-green.json';
import darkBlack from '../../assets/themes/dark-black.json';
import retroAmber from '../../assets/themes/retro-amber.json';
import tokyoNeon from '../../assets/themes/tokyo-neon.json';
import sakuraPixel from '../../assets/themes/sakura-pixel.json';
import gameboyPocket from '../../assets/themes/gameboy-pocket.json';
import nordicFrost from '../../assets/themes/nordic-frost.json';
import pixelerated from '../../assets/themes/pixelerated.json';
import gtaVi from '../../assets/themes/gta-vi.json';
import animeLeaf from '../../assets/themes/anime-leaf.json';

export type CursorStyle = 'block' | 'underline' | 'bar';

export interface ThemeUiPalette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
}

export interface ThemeTerminalPalette {
  foreground: string;
  background: string;
  cursor: string;
  cursorAccent: string;
  selectionBackground: string;
  black: string;
  red: string;
  green: string;
  yellow: string;
  blue: string;
  magenta: string;
  cyan: string;
  white: string;
  brightBlack: string;
  brightRed: string;
  brightGreen: string;
  brightYellow: string;
  brightBlue: string;
  brightMagenta: string;
  brightCyan: string;
  brightWhite: string;
}

export interface ThemeDefinition {
  id: string;
  name: string;
  ui: ThemeUiPalette;
  terminal: ThemeTerminalPalette;
  opacity: number;
  blur: boolean;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  cursorStyle: CursorStyle;
  cursorBlink: boolean;
  pixelMode?: boolean;
  crtEffect?: {
    enabled: boolean;
    scanlineOpacity?: number;
    vignette?: boolean;
  };
  fallingLeaves?: {
    enabled: boolean;
    style?: 'sakura' | 'autumn' | 'mixed';
  };
  recommendedCharacterId?: string;
}

export interface ThemeOverridePatch {
  ui?: Partial<ThemeUiPalette>;
  terminal?: Partial<ThemeTerminalPalette>;
  opacity?: number;
  blur?: boolean;
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  cursorStyle?: CursorStyle;
  cursorBlink?: boolean;
}

export const BUILTIN_THEMES: ThemeDefinition[] = [
  hackerGreen as ThemeDefinition,
  darkBlack as ThemeDefinition,
  retroAmber as ThemeDefinition,
  tokyoNeon as ThemeDefinition,
  sakuraPixel as ThemeDefinition,
  gameboyPocket as ThemeDefinition,
  nordicFrost as ThemeDefinition,
  pixelerated as ThemeDefinition,
  gtaVi as ThemeDefinition,
  animeLeaf as ThemeDefinition,
];

export const DEFAULT_THEME_ID = 'hacker-green';

export function getBuiltinThemeById(id: string): ThemeDefinition | undefined {
  return BUILTIN_THEMES.find((t) => t.id === id);
}

export function mergeThemeWithOverrides(
  base: ThemeDefinition,
  overrides: ThemeOverridePatch,
): ThemeDefinition {
  return {
    ...base,
    opacity: overrides.opacity ?? base.opacity,
    blur: overrides.blur ?? base.blur,
    fontFamily: overrides.fontFamily ?? base.fontFamily,
    fontSize: overrides.fontSize ?? base.fontSize,
    lineHeight: overrides.lineHeight ?? base.lineHeight,
    cursorStyle: overrides.cursorStyle ?? base.cursorStyle,
    cursorBlink: overrides.cursorBlink ?? base.cursorBlink,
    ui: {
      ...base.ui,
      ...overrides.ui,
    },
    terminal: {
      ...base.terminal,
      ...overrides.terminal,
    },
  };
}
