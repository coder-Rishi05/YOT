import { z } from 'zod';

export type SpriteAnimationName = 'idle' | 'typing' | 'success' | 'error';

export const SpriteAnimationRangeSchema = z.object({
  row: z.number().int().min(0),
  frames: z.number().int().min(1),
  fps: z.number().min(1).max(30).optional(),
  loop: z.boolean().optional(),
});

export const SpriteManifestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  author: z.string().default('Yot Original'),
  license: z.string().default('CC0-1.0'),
  frameWidth: z.number().int().min(8).max(256),
  frameHeight: z.number().int().min(8).max(256),
  fps: z.number().min(1).max(30).default(8),
  animations: z.object({
    idle: SpriteAnimationRangeSchema,
    typing: SpriteAnimationRangeSchema.optional(),
    success: SpriteAnimationRangeSchema.optional(),
    error: SpriteAnimationRangeSchema.optional(),
  }),
});

export type SpriteManifest = z.infer<typeof SpriteManifestSchema>;

export interface LoadedSpritePack {
  manifest: SpriteManifest;
  sheetDataUrl: string;
  isBuiltin: boolean;
}

export interface ImportSpriteRequest {
  name: string;
  sheetBase64: string;
  cols: number;
  rows: number;
  imageWidth: number;
  imageHeight: number;
  fps: number;
}
