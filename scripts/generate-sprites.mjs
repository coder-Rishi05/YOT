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

function drawLucia(c) {
  const outline = '#170d1c';
  const skin = '#e8b490';
  const skinShade = '#cf9670';
  const hair = '#2e1b18';
  const hairHighlight = '#4d2f2a';
  const jacket = '#ff3b9a';
  const jacketDark = '#c21e70';
  const top = '#1b1426';
  const cyan = '#38f6ff';
  const eye = '#1b1426';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const yOff = row === 2 ? (col === 1 || col === 2 ? -2 : 0) : col % 2 === 1 ? 1 : 0;
      const sway = col % 2;

      // Flowing wavy hair behind shoulders
      c.fillRect(col, row, 6, 9 + yOff + sway, 4, 15, outline);
      c.fillRect(col, row, 22, 9 + yOff + (1 - sway), 4, 15, outline);
      c.fillRect(col, row, 7, 10 + yOff + sway, 3, 13, hair);
      c.fillRect(col, row, 22, 10 + yOff + (1 - sway), 3, 13, hair);

      // Vice neon pink jacket & dark top
      c.fillRect(col, row, 10, 20 + yOff, 12, 9, outline);
      c.fillRect(col, row, 11, 21 + yOff, 3, 7, jacket);
      c.fillRect(col, row, 18, 21 + yOff, 3, 7, jacket);
      c.fillRect(col, row, 14, 21 + yOff, 4, 7, top);
      c.fillRect(col, row, 11, 26 + yOff, 3, 2, jacketDark);
      c.fillRect(col, row, 18, 26 + yOff, 3, 2, jacketDark);
      c.fillRect(col, row, 15, 22 + yOff, 2, 1, '#ffd166');

      // Head & hair crown
      c.fillRect(col, row, 9, 6 + yOff, 14, 14, outline);
      c.fillRect(col, row, 10, 7 + yOff, 12, 5, hair);
      c.fillRect(col, row, 12, 8 + yOff, 8, 2, hairHighlight);
      c.fillRect(col, row, 10, 11 + yOff, 12, 8, skin);
      c.fillRect(col, row, 10, 17 + yOff, 12, 2, skinShade);
      c.fillRect(col, row, 10, 10 + yOff, 3, 3, hair);
      c.fillRect(col, row, 19, 10 + yOff, 3, 3, hair);

      // Gold hoop earring pixels
      c.setPixel(col, row, 9, 16 + yOff, '#ffd166');
      c.setPixel(col, row, 22, 16 + yOff, '#ffd166');

      // Eyes / Vice shades
      if (row === 0 && col === 3) {
        c.fillRect(col, row, 12, 14 + yOff, 2, 1, eye);
        c.fillRect(col, row, 18, 14 + yOff, 2, 1, eye);
      } else if (row === 2) {
        // Cool Vice sunglasses + gold star
        c.fillRect(col, row, 11, 13 + yOff, 4, 2, '#140c1c');
        c.fillRect(col, row, 17, 13 + yOff, 4, 2, '#140c1c');
        c.fillRect(col, row, 15, 13 + yOff, 2, 1, '#ffd166');
        c.setPixel(col, row, 12, 13 + yOff, cyan);
        c.setPixel(col, row, 18, 13 + yOff, cyan);
        c.fillRect(col, row, 25, 5 + sway, 3, 1, '#ffe066');
        c.fillRect(col, row, 26, 4 + sway, 1, 3, '#ffe066');
      } else if (row === 3) {
        c.setPixel(col, row, 12, 13 + yOff, eye);
        c.setPixel(col, row, 13, 14 + yOff, eye);
        c.setPixel(col, row, 19, 13 + yOff, eye);
        c.setPixel(col, row, 18, 14 + yOff, eye);
        c.fillRect(col, row, 26, 4 + sway, 2, 4, '#ff4d6d');
        c.fillRect(col, row, 26, 9 + sway, 2, 2, '#ff4d6d');
      } else {
        c.fillRect(col, row, 12, 13 + yOff, 2, 3, eye);
        c.fillRect(col, row, 18, 13 + yOff, 2, 3, eye);
        c.setPixel(col, row, 12, 13 + yOff, '#ffffff');
        c.setPixel(col, row, 18, 13 + yOff, '#ffffff');
      }
      c.fillRect(col, row, 15, 17 + yOff, 2, 1, '#c45b76');

      if (row === 1) {
        c.fillRect(col, row, 9, 22 + sway, 3, 2, skin);
        c.fillRect(col, row, 20, 23 - sway, 3, 2, skin);
      }
    }
  }
}

function drawJason(c) {
  const outline = '#121622';
  const skin = '#f2c5a5';
  const skinShade = '#d9a480';
  const hair = '#4a3228';
  const cap = '#134e4a';
  const capAccent = '#38f6ff';
  const shirt = '#14b8a6';
  const shirtDark = '#0f766e';
  const tee = '#f1f5f9';
  const eye = '#1b2030';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const yOff = row === 2 ? (col === 1 || col === 2 ? -2 : 0) : col % 2 === 1 ? 1 : 0;
      const sway = col % 2;

      // Teal Vice button shirt over white tee
      c.fillRect(col, row, 9, 20 + yOff, 14, 9, outline);
      c.fillRect(col, row, 10, 21 + yOff, 4, 7, shirt);
      c.fillRect(col, row, 18, 21 + yOff, 4, 7, shirt);
      c.fillRect(col, row, 14, 21 + yOff, 4, 7, tee);
      c.fillRect(col, row, 10, 26 + yOff, 4, 2, shirtDark);
      c.fillRect(col, row, 18, 26 + yOff, 4, 2, shirtDark);
      c.setPixel(col, row, 11, 23 + yOff, '#ffb84d');
      c.setPixel(col, row, 20, 24 + yOff, '#ff47a3');

      // Head + backward cap
      c.fillRect(col, row, 9, 6 + yOff, 14, 14, outline);
      c.fillRect(col, row, 10, 7 + yOff, 12, 4, cap);
      c.fillRect(col, row, 22, 9 + yOff, 4, 2, cap); // Backward cap brim
      c.fillRect(col, row, 13, 8 + yOff, 4, 1, capAccent);
      c.fillRect(col, row, 10, 11 + yOff, 12, 8, skin);
      c.fillRect(col, row, 10, 17 + yOff, 12, 2, skinShade);
      c.fillRect(col, row, 10, 11 + yOff, 2, 2, hair);
      c.fillRect(col, row, 20, 11 + yOff, 2, 2, hair);

      // Eyes & expression
      if (row === 0 && col === 3) {
        c.fillRect(col, row, 12, 14 + yOff, 2, 1, eye);
        c.fillRect(col, row, 18, 14 + yOff, 2, 1, eye);
      } else if (row === 2) {
        c.fillRect(col, row, 11, 13 + yOff, 4, 2, '#1b2030');
        c.fillRect(col, row, 17, 13 + yOff, 4, 2, '#1b2030');
        c.setPixel(col, row, 12, 13 + yOff, '#ffb84d');
        c.setPixel(col, row, 18, 13 + yOff, '#ffb84d');
        c.fillRect(col, row, 25, 5 + sway, 3, 1, '#ffe066');
        c.fillRect(col, row, 26, 4 + sway, 1, 3, '#ffe066');
      } else if (row === 3) {
        c.setPixel(col, row, 12, 13 + yOff, eye);
        c.setPixel(col, row, 13, 14 + yOff, eye);
        c.setPixel(col, row, 19, 13 + yOff, eye);
        c.setPixel(col, row, 18, 14 + yOff, eye);
        c.fillRect(col, row, 26, 4 + sway, 2, 4, '#ff4d6d');
        c.fillRect(col, row, 26, 9 + sway, 2, 2, '#ff4d6d');
      } else {
        c.fillRect(col, row, 12, 13 + yOff, 2, 3, eye);
        c.fillRect(col, row, 18, 13 + yOff, 2, 3, eye);
        c.setPixel(col, row, 12, 13 + yOff, '#ffffff');
        c.setPixel(col, row, 18, 13 + yOff, '#ffffff');
      }
      c.fillRect(col, row, 15, 17 + yOff, 2, 1, '#b57b60');

      if (row === 1) {
        c.fillRect(col, row, 8, 22 + sway, 3, 2, skin);
        c.fillRect(col, row, 21, 23 - sway, 3, 2, skin);
      }
    }
  }
}

function drawErenYeager(c) {
  const outline = '#12101a';
  const skin = '#f7d9c4';
  const skinShade = '#dfb79e';
  const hair = '#2b1d19';
  const hairHighlight = '#4a322b';
  const cloak = '#1f5e36';
  const cloakDark = '#133d22';
  const jacket = '#6e4730';
  const tunic = '#efe6d5';
  const emerald = '#2ee69d';
  const crimson = '#ff4455';

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const yOff = row === 2 ? (col === 1 || col === 2 ? -2 : 0) : col % 2 === 1 ? 1 : 0;
      const flutter = col % 2;

      // Survey Corps green cloak flowing at edges
      c.fillRect(col, row, 7, 20 + yOff, 18, 9, outline);
      c.fillRect(col, row, 8, 21 + yOff + flutter, 4, 7, cloak);
      c.fillRect(col, row, 20, 21 + yOff + (1 - flutter), 4, 7, cloak);
      c.fillRect(col, row, 8, 25 + yOff + flutter, 4, 3, cloakDark);
      c.fillRect(col, row, 20, 25 + yOff + (1 - flutter), 4, 3, cloakDark);

      // Brown cropped scout jacket & cream tunic
      c.fillRect(col, row, 12, 21 + yOff, 8, 7, jacket);
      c.fillRect(col, row, 14, 21 + yOff, 4, 7, tunic);
      c.setPixel(col, row, 9, 23 + yOff, '#e2e8f0'); // Wings emblem pixel
      c.setPixel(col, row, 22, 23 + yOff, '#38bdf8');

      // Messy anime hair & parted bangs
      c.fillRect(col, row, 8, 5 + yOff, 16, 15, outline);
      c.fillRect(col, row, 9, 6 + yOff, 14, 6, hair);
      c.fillRect(col, row, 11, 7 + yOff, 10, 2, hairHighlight);
      c.fillRect(col, row, 9, 12 + yOff, 14, 7, skin);
      c.fillRect(col, row, 9, 17 + yOff, 14, 2, skinShade);
      // Parted framing bangs
      c.fillRect(col, row, 9, 10 + yOff, 3, 6, hair);
      c.fillRect(col, row, 20, 10 + yOff, 3, 6, hair);
      c.fillRect(col, row, 14, 10 + yOff, 4, 2, hair);
      c.setPixel(col, row, 15, 12 + yOff, hair);

      // Determined emerald anime eyes (glowing red on error)
      const eyeColor = row === 3 ? crimson : emerald;
      if (row === 0 && col === 3) {
        c.fillRect(col, row, 12, 14 + yOff, 2, 1, outline);
        c.fillRect(col, row, 18, 14 + yOff, 2, 1, outline);
      } else {
        c.fillRect(col, row, 11, 13 + yOff, 3, 3, outline);
        c.fillRect(col, row, 18, 13 + yOff, 3, 3, outline);
        c.fillRect(col, row, 12, 14 + yOff, 2, 2, eyeColor);
        c.fillRect(col, row, 18, 14 + yOff, 2, 2, eyeColor);
        c.setPixel(col, row, 12, 14 + yOff, '#ffffff');
        c.setPixel(col, row, 18, 14 + yOff, '#ffffff');
      }

      if (row === 2) {
        c.fillRect(col, row, 25, 5 + flutter, 3, 1, '#ffe066');
        c.fillRect(col, row, 26, 4 + flutter, 1, 3, '#ffe066');
      } else if (row === 3) {
        c.fillRect(col, row, 26, 4 + flutter, 2, 4, crimson);
        c.fillRect(col, row, 26, 9 + flutter, 2, 2, crimson);
      }

      c.fillRect(col, row, 15, 17 + yOff, 2, 1, '#a8715a');

      if (row === 1) {
        c.fillRect(col, row, 9, 22 + flutter, 3, 2, skin);
        c.fillRect(col, row, 20, 23 - flutter, 3, 2, skin);
      }
    }
  }
}

const CHARACTERS = [
  { id: 'bit-neko', name: 'Bit-Neko', draw: drawBitNeko },
  { id: 'cyber-chan', name: 'Cyber-Chan', draw: drawCyberChan },
  { id: 'retro-bot', name: 'Retro-Bot', draw: drawRetroBot },
  { id: 'lucia', name: 'Lucia', draw: drawLucia },
  { id: 'jason', name: 'Jason', draw: drawJason },
  { id: 'eren-yeager', name: 'Eren Yeager', draw: drawErenYeager },
];

const spritesRoot = join(process.cwd(), 'assets', 'sprites');
mkdirSync(spritesRoot, { recursive: true });

writeFileSync(
  join(spritesRoot, 'LICENSE.txt'),
  `Yot Built-in Pixel Companion Sprites (Bit-Neko, Cyber-Chan, Retro-Bot, Lucia, Jason, Eren Yeager)
License: CC0 1.0 Universal (Public Domain Dedication)

All built-in sprite sheets in assets/sprites/ are original pixel-art creations
generated specifically for Yot and dedicated to the public domain under CC0-1.0.
No external copyrighted art assets are included.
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

process.stdout.write(`Generated ${CHARACTERS.length} sprite packs in assets/sprites/\n`);
