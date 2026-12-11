import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { deflateSync } from 'node:zlib';

const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256, 512];
const ICO_SIZES = [16, 32, 48, 256];

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function hexToRgba(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    clean.length === 8 ? parseInt(clean.slice(6, 8), 16) : 255,
  ];
}

/**
 * Draws a crisp 32x32 pixel-art Yot terminal emblem and integer/nearest-neighbor scales it.
 */
function renderBaseGrid() {
  const S = 32;
  const grid = Array.from({ length: S }, () => Array(S).fill('#00000000'));

  const set = (x, y, color) => {
    if (x >= 0 && x < S && y >= 0 && y < S) {
      grid[y][x] = color;
    }
  };
  const rect = (x0, y0, w, h, color) => {
    for (let y = y0; y < y0 + h; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) {
        set(x, y, color);
      }
    }
  };

  // Outer pixel terminal bezel with cat-ear pixel notches at top corners
  rect(2, 4, 28, 25, '#1b2638');
  rect(3, 3, 26, 27, '#1b2638');
  rect(4, 2, 24, 29, '#1b2638');

  // Subtle cat ears on top-left and top-right of the terminal frame
  rect(4, 1, 4, 2, '#33ff66');
  rect(5, 0, 2, 1, '#33ff66');
  rect(24, 1, 4, 2, '#33ff66');
  rect(25, 0, 2, 1, '#33ff66');

  // Inner dark screen
  rect(4, 5, 24, 23, '#090e14');
  rect(4, 5, 24, 4, '#131b26');

  // Traffic-light dots in top bar
  rect(6, 6, 2, 2, '#ff5f56');
  rect(9, 6, 2, 2, '#ffbd2e');
  rect(12, 6, 2, 2, '#27c93f');

  // Pixel `>` prompt in neon green
  rect(7, 13, 2, 2, '#33ff66');
  rect(9, 15, 2, 2, '#33ff66');
  rect(11, 17, 2, 2, '#33ff66');
  rect(9, 19, 2, 2, '#33ff66');
  rect(7, 21, 2, 2, '#33ff66');

  // Pixel `_` block cursor
  rect(16, 20, 7, 3, '#33ff66');
  rect(17, 21, 5, 1, '#b8ffd0');

  return grid;
}

function scaleGridToRgba(grid, targetSize) {
  const baseSize = grid.length;
  const rgba = Buffer.alloc(targetSize * targetSize * 4, 0);
  for (let y = 0; y < targetSize; y += 1) {
    const sy = Math.floor((y * baseSize) / targetSize);
    for (let x = 0; x < targetSize; x += 1) {
      const sx = Math.floor((x * baseSize) / targetSize);
      const [r, g, b, a] = hexToRgba(grid[sy][sx]);
      const idx = (y * targetSize + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }
  return rgba;
}

function buildIcoFromPngs(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;

  for (const { size, png } of entries) {
    const entry = Buffer.alloc(16);
    entry[0] = size >= 256 ? 0 : size;
    entry[1] = size >= 256 ? 0 : size;
    entry[2] = 0; // palette
    entry[3] = 0; // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

const outDir = join(process.cwd(), 'assets', 'icons');
mkdirSync(outDir, { recursive: true });

const baseGrid = renderBaseGrid();
const pngBySize = new Map();

for (const size of ICON_SIZES) {
  const rgba = scaleGridToRgba(baseGrid, size);
  const png = encodePngRgba(size, size, rgba);
  pngBySize.set(size, png);
  writeFileSync(join(outDir, `${size}x${size}.png`), png);
}

writeFileSync(join(outDir, 'icon.png'), pngBySize.get(512));

const icoBuffer = buildIcoFromPngs(ICO_SIZES.map((size) => ({ size, png: pngBySize.get(size) })));
writeFileSync(join(outDir, 'icon.ico'), icoBuffer);

process.stdout.write(`Generated PNG icons (${ICON_SIZES.join(', ')}) and icon.ico in ${outDir}\n`);
