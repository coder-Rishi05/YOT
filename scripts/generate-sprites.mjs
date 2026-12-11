import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { deflateSync } from 'node:zlib';

const FRAME_W = 32;
const FRAME_H = 32;
const COLS = 4;
const ROWS = 4;
const SHEET_W = FRAME_W * COLS;
const SHEET_H = FRAME_H * ROWS;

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
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter: None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = deflateSync(raw);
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

function createCanvas() {
  const buf = Buffer.alloc(SHEET_W * SHEET_H * 4, 0);
  return {
    buf,
    setPixel(fx, fy, x, y, hex) {
      if (x < 0 || x >= FRAME_W || y < 0 || y >= FRAME_H) return;
      const gx = fx * FRAME_W + x;
      const gy = fy * FRAME_H + y;
      const idx = (gy * SHEET_W + gx) * 4;
      const [r, g, b, a] = hexToRgba(hex);
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      buf[idx + 3] = a;
    },
    fillRect(fx, fy, x0, y0, w, h, hex) {
      for (let dy = 0; dy < h; dy += 1) {
        for (let dx = 0; dx < w; dx += 1) {
          this.setPixel(fx, fy, x0 + dx, y0 + dy, hex);
        }
      }
    },
  };
}

function drawBitNeko(c) {
  const outline = '#1b1426';
  const fur = '#f7f3ff';
  const furShade = '#d9cff0';
  const earInner = '#ff88b8';
  const hoodie = '#33ff66';
  const hoodieDark = '#1aa33d';
  const eye = '#211833';
  const blush = '#ff7eb6';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const bob =
        row === 0
          ? col % 2 === 1
            ? 1
            : 0
          : row === 1
            ? col % 2 === 0
              ? -1
              : 0
            : row === 2
              ? col === 1 || col === 2
                ? -2
                : 0
              : col % 2 === 1
                ? 1
                : 0;
      const yOff = bob;

      // Tail
      const tailY = 22 + (col % 2 === 0 ? 0 : -1) + yOff;
      c.fillRect(col, row, 23, tailY, 4, 2, outline);
      c.fillRect(col, row, 24, tailY, 2, 1, fur);

      // Hoodie body
      c.fillRect(col, row, 10, 20 + yOff, 12, 9, outline);
      c.fillRect(col, row, 11, 21 + yOff, 10, 7, hoodie);
      c.fillRect(col, row, 11, 26 + yOff, 10, 2, hoodieDark);

      // Paws
      const leftPawY = row === 1 && col % 2 === 0 ? 21 : 24;
      const rightPawY = row === 1 && col % 2 === 1 ? 21 : 24;
      c.fillRect(col, row, 9, leftPawY + yOff, 3, 3, fur);
      c.fillRect(col, row, 20, rightPawY + yOff, 3, 3, fur);

      // Cat ears
      c.fillRect(col, row, 9, 5 + yOff, 4, 4, outline);
      c.fillRect(col, row, 19, 5 + yOff, 4, 4, outline);
      c.fillRect(col, row, 10, 6 + yOff, 2, 3, fur);
      c.fillRect(col, row, 20, 6 + yOff, 2, 3, fur);
      c.setPixel(col, row, 11, 7 + yOff, earInner);
      c.setPixel(col, row, 20, 7 + yOff, earInner);

      // Chibi head
      c.fillRect(col, row, 8, 8 + yOff, 16, 12, outline);
      c.fillRect(col, row, 9, 9 + yOff, 14, 10, fur);
      c.fillRect(col, row, 9, 17 + yOff, 14, 2, furShade);

      // Eyes & expression
      if (row === 0 && col === 3) {
        // Blink frame
        c.fillRect(col, row, 11, 14 + yOff, 3, 1, eye);
        c.fillRect(col, row, 18, 14 + yOff, 3, 1, eye);
      } else if (row === 2) {
        // Happy ^_^ eyes + star
        c.fillRect(col, row, 11, 13 + yOff, 3, 1, eye);
        c.fillRect(col, row, 18, 13 + yOff, 3, 1, eye);
        c.setPixel(col, row, 10, 14 + yOff, eye);
        c.setPixel(col, row, 14, 14 + yOff, eye);
        c.setPixel(col, row, 17, 14 + yOff, eye);
        c.setPixel(col, row, 21, 14 + yOff, eye);
        c.setPixel(col, row, 26, 5 + (col % 2), '#ffe066');
        c.fillRect(col, row, 25, 6 + (col % 2), 3, 1, '#ffe066');
      } else if (row === 3) {
        // Dizzy/shocked >_< + ! mark
        c.setPixel(col, row, 11, 13 + yOff, eye);
        c.setPixel(col, row, 12, 14 + yOff, eye);
        c.setPixel(col, row, 11, 15 + yOff, eye);
        c.setPixel(col, row, 20, 13 + yOff, eye);
        c.setPixel(col, row, 19, 14 + yOff, eye);
        c.setPixel(col, row, 20, 15 + yOff, eye);
        c.fillRect(col, row, 26, 4 + (col % 2), 2, 4, '#ff5c5c');
        c.fillRect(col, row, 26, 9 + (col % 2), 2, 2, '#ff5c5c');
      } else {
        // Expressive anime eyes + highlights
        c.fillRect(col, row, 11, 12 + yOff, 3, 4, eye);
        c.fillRect(col, row, 18, 12 + yOff, 3, 4, eye);
        c.setPixel(col, row, 11, 12 + yOff, '#ffffff');
        c.setPixel(col, row, 18, 12 + yOff, '#ffffff');
      }

      // Blush & tiny mouth
      c.fillRect(col, row, 10, 16 + yOff, 2, 1, blush);
      c.fillRect(col, row, 20, 16 + yOff, 2, 1, blush);
      c.fillRect(col, row, 15, 16 + yOff, 2, 1, eye);
    }
  }
}

function drawCyberChan(c) {
  const outline = '#120d1d';
  const skin = '#ffe2d6';
  const hair = '#ff4ecd';
  const hairDark = '#b82590';
  const jacket = '#1e2645';
  const visor = '#00f5d4';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const yOff = row === 2 ? (col === 1 || col === 2 ? -2 : 0) : col % 2 === 1 ? 1 : 0;

      // Twin-tails swaying
      const tailShift = col % 2;
      c.fillRect(col, row, 5, 11 + yOff + tailShift, 3, 9, hairDark);
      c.fillRect(col, row, 24, 11 + yOff + (1 - tailShift), 3, 9, hairDark);

      // Jacket
      c.fillRect(col, row, 10, 20 + yOff, 12, 9, outline);
      c.fillRect(col, row, 11, 21 + yOff, 10, 7, jacket);
      c.fillRect(col, row, 14, 21 + yOff, 4, 7, visor);

      // Hair crown & bangs
      c.fillRect(col, row, 8, 6 + yOff, 16, 13, outline);
      c.fillRect(col, row, 9, 7 + yOff, 14, 5, hair);
      c.fillRect(col, row, 9, 12 + yOff, 14, 6, skin);
      c.fillRect(col, row, 9, 9 + yOff, 4, 4, hair);
      c.fillRect(col, row, 19, 9 + yOff, 4, 4, hair);

      // Headphones
      c.fillRect(col, row, 7, 10 + yOff, 2, 6, visor);
      c.fillRect(col, row, 23, 10 + yOff, 2, 6, visor);

      // Visor / Eyes
      if (row === 3) {
        c.fillRect(col, row, 11, 13 + yOff, 10, 3, '#ff5577');
        c.fillRect(col, row, 26, 4 + (col % 2), 2, 4, '#ff5577');
        c.fillRect(col, row, 26, 9 + (col % 2), 2, 2, '#ff5577');
      } else {
        c.fillRect(col, row, 10, 12 + yOff, 12, 4, outline);
        c.fillRect(col, row, 11, 13 + yOff, 10, 2, visor);
        if (row === 1) {
          c.setPixel(col, row, 12 + ((col * 2) % 8), 13 + yOff, '#ffffff');
        }
        if (row === 2) {
          c.fillRect(col, row, 25, 5 + (col % 2), 3, 1, '#ffe066');
          c.fillRect(col, row, 26, 4 + (col % 2), 1, 3, '#ffe066');
        }
      }

      // Hands typing on row 1
      if (row === 1) {
        c.fillRect(col, row, 10, 22 + (col % 2), 3, 2, skin);
        c.fillRect(col, row, 19, 23 - (col % 2), 3, 2, skin);
      }
    }
  }
}

function drawRetroBot(c) {
  const outline = '#121820';
  const chassis = '#9fb3c8';
  const chassisDark = '#627d98';
  const screen = '#0b1912';
  const glow = '#33ff66';
  const warn = '#ff7b72';
  const gold = '#ffd166';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const yOff = row === 2 ? (col === 1 || col === 2 ? -2 : 0) : col % 2 === 1 ? 1 : 0;
      const led = row === 3 ? warn : row === 2 ? gold : glow;

      // Antenna
      c.fillRect(col, row, 15, 3 + yOff, 2, 4, outline);
      c.fillRect(col, row, 14, 2 + yOff, 4, 2, col % 2 === 0 ? led : '#ffffff');

      // CRT Head
      c.fillRect(col, row, 7, 7 + yOff, 18, 13, outline);
      c.fillRect(col, row, 8, 8 + yOff, 16, 11, chassis);
      c.fillRect(col, row, 10, 10 + yOff, 12, 7, screen);

      // LED Eyes
      if (row === 0 && col === 3) {
        c.fillRect(col, row, 11, 13 + yOff, 3, 1, led);
        c.fillRect(col, row, 18, 13 + yOff, 3, 1, led);
      } else if (row === 2) {
        c.fillRect(col, row, 11, 12 + yOff, 3, 3, led);
        c.fillRect(col, row, 18, 12 + yOff, 3, 3, led);
        c.fillRect(col, row, 14, 15 + yOff, 4, 1, led);
      } else if (row === 3) {
        c.setPixel(col, row, 11, 12 + yOff, led);
        c.setPixel(col, row, 13, 12 + yOff, led);
        c.setPixel(col, row, 12, 13 + yOff, led);
        c.setPixel(col, row, 11, 14 + yOff, led);
        c.setPixel(col, row, 13, 14 + yOff, led);
        c.setPixel(col, row, 18, 12 + yOff, led);
        c.setPixel(col, row, 20, 12 + yOff, led);
        c.setPixel(col, row, 19, 13 + yOff, led);
        c.setPixel(col, row, 18, 14 + yOff, led);
        c.setPixel(col, row, 20, 14 + yOff, led);
      } else {
        c.fillRect(col, row, 11, 12 + yOff, 3, 3, led);
        c.fillRect(col, row, 18, 12 + yOff, 3, 3, led);
      }

      // Body
      c.fillRect(col, row, 10, 20 + yOff, 12, 8, outline);
      c.fillRect(col, row, 11, 21 + yOff, 10, 6, chassisDark);
      c.fillRect(col, row, 13, 22 + yOff, 6, 3, led);

      // Arms
      const armOffset = row === 1 ? (col % 2 === 0 ? -2 : 0) : 0;
      c.fillRect(col, row, 7, 21 + yOff + armOffset, 3, 5, chassis);
      c.fillRect(col, row, 22, 21 + yOff - armOffset, 3, 5, chassis);
    }
  }
}

const CHARACTERS = [
  { id: 'bit-neko', name: 'Bit-Neko', draw: drawBitNeko },
  { id: 'cyber-chan', name: 'Cyber-Chan', draw: drawCyberChan },
  { id: 'retro-bot', name: 'Retro-Bot', draw: drawRetroBot },
];

const spritesRoot = join(process.cwd(), 'assets', 'sprites');
mkdirSync(spritesRoot, { recursive: true });

writeFileSync(
  join(spritesRoot, 'LICENSE.txt'),
  `Yot Built-in Pixel Companion Sprites (Bit-Neko, Cyber-Chan, Retro-Bot)
License: CC0 1.0 Universal (Public Domain Dedication)

All built-in sprite sheets in assets/sprites/ are original pixel-art creations
generated specifically for Yot and dedicated to the public domain under CC0-1.0.
No copyrighted characters or external proprietary assets are included.
`,
  'utf8',
);

for (const char of CHARACTERS) {
  const dir = join(spritesRoot, char.id);
  mkdirSync(dir, { recursive: true });

  const canvas = createCanvas();
  char.draw(canvas);
  const png = encodePngRgba(SHEET_W, SHEET_H, canvas.buf);
  writeFileSync(join(dir, 'sheet.png'), png);

  const manifest = {
    id: char.id,
    name: char.name,
    author: 'Yot Original',
    license: 'CC0-1.0',
    frameWidth: FRAME_W,
    frameHeight: FRAME_H,
    fps: 8,
    animations: {
      idle: { row: 0, frames: 4, fps: 6, loop: true },
      typing: { row: 1, frames: 4, fps: 10, loop: true },
      success: { row: 2, frames: 4, fps: 10, loop: false },
      error: { row: 3, frames: 4, fps: 8, loop: false },
    },
  };
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
}

process.stdout.write('Generated 3 sprite packs in assets/sprites/\n');
