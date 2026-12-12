import { parse as parseJsonc, printParseErrorCode, type ParseError } from 'jsonc-parser';
import { z } from 'zod';
import { DEFAULT_THEME_ID } from './themes';

const ThemeUiSchema = z.object({
  bg: z.string().min(1),
  surface: z.string().min(1),
  surfaceAlt: z.string().min(1),
  border: z.string().min(1),
  text: z.string().min(1),
  textMuted: z.string().min(1),
  accent: z.string().min(1),
});

const ThemeTerminalSchema = z.object({
  foreground: z.string().min(1),
  background: z.string().min(1),
  cursor: z.string().min(1),
  cursorAccent: z.string().min(1),
  selectionBackground: z.string().min(1),
  black: z.string().min(1),
  red: z.string().min(1),
  green: z.string().min(1),
  yellow: z.string().min(1),
  blue: z.string().min(1),
  magenta: z.string().min(1),
  cyan: z.string().min(1),
  white: z.string().min(1),
  brightBlack: z.string().min(1),
  brightRed: z.string().min(1),
  brightGreen: z.string().min(1),
  brightYellow: z.string().min(1),
  brightBlue: z.string().min(1),
  brightMagenta: z.string().min(1),
  brightCyan: z.string().min(1),
  brightWhite: z.string().min(1),
});

export const CustomThemeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ui: ThemeUiSchema,
  terminal: ThemeTerminalSchema,
  opacity: z.number().min(0.3).max(1),
  blur: z.boolean(),
  fontFamily: z.string().min(1),
  fontSize: z.number().int().min(8).max(32),
  lineHeight: z.number().min(1).max(2),
  cursorStyle: z.enum(['block', 'underline', 'bar']),
  cursorBlink: z.boolean(),
  pixelMode: z.boolean().optional(),
  crtEffect: z
    .object({
      enabled: z.boolean(),
      scanlineOpacity: z.number().min(0).max(0.5).optional(),
      vignette: z.boolean().optional(),
    })
    .optional(),
  fallingLeaves: z
    .object({
      enabled: z.boolean(),
      style: z.enum(['sakura', 'autumn', 'mixed']).optional(),
    })
    .optional(),
  recommendedCharacterId: z.string().min(1).optional(),
});

const ThemeOverridePatchSchema = z
  .object({
    ui: ThemeUiSchema.partial().optional(),
    terminal: ThemeTerminalSchema.partial().optional(),
    opacity: z.number().min(0.3).max(1).optional(),
    blur: z.boolean().optional(),
    fontFamily: z.string().min(1).optional(),
    fontSize: z.number().int().min(8).max(32).optional(),
    lineHeight: z.number().min(1).max(2).optional(),
    cursorStyle: z.enum(['block', 'underline', 'bar']).optional(),
    cursorBlink: z.boolean().optional(),
  })
  .default({});

export const ShortcutSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum(['app', 'folder', 'url', 'command']),
  target: z.string().min(1),
  args: z.array(z.string()).optional(),
  keybinding: z.string().optional(),
  alias: z.string().optional(),
});

export const YotConfigSchema = z.object({
  version: z.literal(1).default(1),
  general: z
    .object({
      defaultShell: z.string().min(1).default('auto'),
      scrollback: z.number().int().min(100).max(100000).default(10000),
      copyOnSelect: z.boolean().default(false),
      confirmOnCloseRunning: z.boolean().default(true),
      checkUpdates: z.boolean().default(true),
    })
    .prefault({}),
  window: z
    .object({
      opacity: z.number().min(0.3).max(1).default(0.96),
      blur: z.boolean().default(true),
      cornerRadius: z.number().int().min(0).max(24).default(12),
      restoreBounds: z.boolean().default(true),
    })
    .prefault({}),
  appearance: z
    .object({
      theme: z.string().min(1).default(DEFAULT_THEME_ID),
      fontFamily: z
        .string()
        .min(1)
        .default('"JetBrains Mono", "Cascadia Mono", Consolas, monospace'),
      fontSize: z.number().int().min(8).max(32).default(14),
      lineHeight: z.number().min(1).max(2).default(1.22),
      cursorStyle: z.enum(['block', 'underline', 'bar']).default('block'),
      cursorBlink: z.boolean().default(true),
      pixelMode: z.boolean().default(false),
      fallingLeaves: z.boolean().default(false),
      crtEffect: z
        .object({
          enabled: z.boolean().default(false),
          scanlineOpacity: z.number().min(0).max(0.5).default(0.14),
          vignette: z.boolean().default(true),
        })
        .prefault({}),
      customOverrides: ThemeOverridePatchSchema,
      customThemes: z.array(CustomThemeSchema).default([]),
    })
    .prefault({}),
  companion: z
    .object({
      enabled: z.boolean().default(true),
      characterId: z.string().min(1).default('bit-neko'),
      position: z.enum(['bottom-right', 'bottom-left', 'top-right']).default('bottom-right'),
      scale: z.number().int().min(1).max(4).default(2),
      opacity: z.number().min(0.1).max(1).default(0.9),
      reactToCommands: z.boolean().default(true),
    })
    .prefault({}),
  search: z
    .object({
      hotkey: z.string().min(1).default('Ctrl+Shift+F'),
      roots: z.array(z.string()).default(['~']),
      excludeGlobs: z
        .array(z.string())
        .default(['**/node_modules/**', '**/.git/**', '**/target/**']),
      includeHidden: z.boolean().default(false),
      maxIndexFiles: z.number().int().min(1000).max(1000000).default(250000),
      defaultAction: z
        .enum(['copy-path', 'cd-folder', 'insert-path', 'open-file'])
        .default('cd-folder'),
    })
    .prefault({}),
  shortcuts: z.array(ShortcutSchema).default([]),
});

export type YotConfig = z.infer<typeof YotConfigSchema>;
export type ShortcutConfig = z.infer<typeof ShortcutSchema>;

export const DEFAULT_CONFIG: YotConfig = YotConfigSchema.parse({});

export type ParseConfigResult = { ok: true; config: YotConfig } | { ok: false; error: string };

export function parseConfigText(rawText: string): ParseConfigResult {
  const errors: ParseError[] = [];
  const parsed: unknown = parseJsonc(rawText, errors, {
    allowTrailingComma: true,
    disallowComments: false,
  });

  if (errors.length > 0) {
    const first = errors[0];
    return {
      ok: false,
      error: `JSONC syntax error (${printParseErrorCode(first.error)}) at offset ${first.offset}`,
    };
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Configuration root must be a JSON/JSONC object',
    };
  }

  const validation = YotConfigSchema.safeParse(parsed);
  if (!validation.success) {
    const issue = validation.error.issues[0];
    const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
    return {
      ok: false,
      error: `Invalid config at "${path}": ${issue.message}`,
    };
  }

  return { ok: true, config: validation.data };
}

export function renderConfigTemplate(config: YotConfig = DEFAULT_CONFIG): string {
  const jsonBody = JSON.stringify(config, null, 2);
  return [
    '// Yot Terminal Configuration (JSON with Comments)',
    '// Changes saved here hot-reload automatically.',
    jsonBody,
    '',
  ].join('\n');
}
