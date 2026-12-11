import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  SpriteManifestSchema,
  type ImportSpriteRequest,
  type LoadedSpritePack,
  type SpriteManifest,
} from '../../shared/sprites';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function slugifySpriteName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'custom-sprite';
}

function loadPacksFromDir(rootDir: string, isBuiltin: boolean): LoadedSpritePack[] {
  if (!existsSync(rootDir)) return [];
  const packs: LoadedSpritePack[] = [];

  let entries;
  try {
    entries = readdirSync(rootDir, { withFileTypes: true });
  } catch {
    return [];
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const packDir = join(rootDir, entry.name);
    const manifestPath = join(packDir, 'manifest.json');
    const sheetPath = join(packDir, 'sheet.png');
    if (!existsSync(manifestPath) || !existsSync(sheetPath)) continue;

    try {
      const rawManifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as unknown;
      const parsed = SpriteManifestSchema.safeParse(rawManifest);
      if (!parsed.success) continue;

      const pngBuffer = readFileSync(sheetPath);
      const sheetDataUrl = `data:image/png;base64,${pngBuffer.toString('base64')}`;

      packs.push({
        manifest: parsed.data,
        sheetDataUrl,
        isBuiltin,
      });
    } catch {
      // Skip malformed sprite packs without crashing startup.
    }
  }

  return packs;
}

export class SpriteService {
  private readonly builtinDir: string;
  private readonly userSpritesDir: string;

  constructor(builtinDir: string, configDir: string) {
    this.builtinDir = builtinDir;
    this.userSpritesDir = join(configDir, 'sprites');
  }

  listSprites(): LoadedSpritePack[] {
    const builtins = loadPacksFromDir(this.builtinDir, true);
    const custom = loadPacksFromDir(this.userSpritesDir, false);
    const byId = new Map<string, LoadedSpritePack>();
    for (const pack of builtins) {
      byId.set(pack.manifest.id, pack);
    }
    for (const pack of custom) {
      byId.set(pack.manifest.id, pack);
    }
    return [...byId.values()];
  }

  importSprite(request: ImportSpriteRequest): LoadedSpritePack {
    const cleanName = request.name.trim();
    if (!cleanName) {
      throw new Error('Sprite name is required');
    }

    const cols = Math.max(1, Math.floor(request.cols));
    const rows = Math.max(1, Math.floor(request.rows));
    const frameWidth = Math.max(8, Math.floor(request.imageWidth / cols));
    const frameHeight = Math.max(8, Math.floor(request.imageHeight / rows));

    const base64Body = request.sheetBase64.includes(',')
      ? request.sheetBase64.split(',')[1]
      : request.sheetBase64;
    const pngBuffer = Buffer.from(base64Body, 'base64');
    if (pngBuffer.length < 24 || !pngBuffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
      throw new Error('Uploaded file must be a valid PNG sprite sheet');
    }

    mkdirSync(this.userSpritesDir, { recursive: true });
    const baseSlug = `custom-${slugifySpriteName(cleanName)}`;
    let id = baseSlug;
    let counter = 2;
    while (existsSync(join(this.userSpritesDir, id))) {
      id = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const targetDir = join(this.userSpritesDir, id);
    mkdirSync(targetDir, { recursive: true });

    const manifest: SpriteManifest = {
      id,
      name: cleanName,
      author: 'User Imported',
      license: 'User Supplied',
      frameWidth,
      frameHeight,
      fps: Math.max(1, Math.min(30, Math.round(request.fps || 8))),
      animations: {
        idle: { row: 0, frames: cols, fps: Math.max(1, Math.round(request.fps || 8)), loop: true },
        ...(rows >= 2 ? { typing: { row: 1, frames: cols, loop: true } } : {}),
        ...(rows >= 3 ? { success: { row: 2, frames: cols, loop: false } } : {}),
        ...(rows >= 4 ? { error: { row: 3, frames: cols, loop: false } } : {}),
      },
    };

    writeFileSync(join(targetDir, 'sheet.png'), pngBuffer);
    writeFileSync(join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

    return {
      manifest,
      sheetDataUrl: `data:image/png;base64,${pngBuffer.toString('base64')}`,
      isBuiltin: false,
    };
  }

  deleteCustomSprite(spriteId: string): boolean {
    if (!spriteId.startsWith('custom-')) {
      return false;
    }
    const targetDir = join(this.userSpritesDir, spriteId);
    if (!existsSync(targetDir)) return false;
    rmSync(targetDir, { recursive: true, force: true });
    return true;
  }
}
