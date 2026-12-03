// AgentQuest profile card — procedural render (no embedded images).
// Draws a 1024x1024 PNG with a hand-written 5x7 bitmap font, shape-drawn
// badge medallion, and a minimal PNG encoder. Node stdlib only.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- font --
// 5x7 bitmap glyphs: each glyph is 7 rows, each row a 5-bit number.
// Bit 4 is the leftmost pixel. Lowercase maps to uppercase.
const FONT: Record<string, number[]> = {
  " ": [0, 0, 0, 0, 0, 0, 0],
  A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
  C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
  D: [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
  E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
  F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
  G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01111],
  H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
  I: [0b01110, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  J: [0b00111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
  K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
  L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
  M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
  N: [0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001],
  O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
  Q: [0b01110, 0b10001, 0b10001, 0b10001, 0b10101, 0b10010, 0b01101],
  R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
  S: [0b01111, 0b10000, 0b10000, 0b01110, 0b00001, 0b00001, 0b11110],
  T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
  V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
  W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b11011, 0b10001],
  X: [0b10001, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001, 0b10001],
  Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
  Z: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b10000, 0b11111],
  "0": [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
  "1": [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
  "2": [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
  "3": [0b11111, 0b00010, 0b00100, 0b00010, 0b00001, 0b10001, 0b01110],
  "4": [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
  "5": [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
  "6": [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
  "7": [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
  "8": [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
  "9": [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
  ".": [0, 0, 0, 0, 0, 0b01100, 0b01100],
  ",": [0, 0, 0, 0, 0b01100, 0b00100, 0b01000],
  "-": [0, 0, 0, 0b01110, 0, 0, 0],
  ":": [0, 0b01100, 0b01100, 0, 0b01100, 0b01100, 0],
  "/": [0b00001, 0b00010, 0b00010, 0b00100, 0b01000, 0b01000, 0b10000],
  "'": [0b00100, 0b00100, 0b01000, 0, 0, 0, 0],
  "!": [0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0, 0b00100],
  "?": [0b01110, 0b10001, 0b00001, 0b00110, 0b00100, 0, 0b00100],
  "(": [0b00010, 0b00100, 0b01000, 0b01000, 0b01000, 0b00100, 0b00010],
  ")": [0b01000, 0b00100, 0b00010, 0b00010, 0b00010, 0b00100, 0b01000],
  "&": [0b01100, 0b10010, 0b10100, 0b01000, 0b10101, 0b10010, 0b01101],
  "+": [0, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0],
  "=": [0, 0, 0b11111, 0, 0b11111, 0, 0],
  "%": [0b11001, 0b11010, 0b00010, 0b00100, 0b01000, 0b01011, 0b10011],
  _: [0, 0, 0, 0, 0, 0, 0b11111],
  "@": [0b01110, 0b10001, 0b10111, 0b10101, 0b10110, 0b10000, 0b01110],
  "*": [0, 0b10101, 0b01110, 0b11111, 0b01110, 0b10101, 0],
  "#": [0b01010, 0b01010, 0b11111, 0b01010, 0b11111, 0b01010, 0b01010],
  $: [0b00100, 0b01111, 0b10100, 0b01110, 0b00101, 0b11110, 0b00100],
  '"': [0b01010, 0b01010, 0, 0, 0, 0, 0],
  ";": [0, 0b01100, 0b01100, 0, 0b01100, 0b00100, 0b01000],
  "[": [0b01110, 0b01000, 0b01000, 0b01000, 0b01000, 0b01000, 0b01110],
  "]": [0b01110, 0b00010, 0b00010, 0b00010, 0b00010, 0b00010, 0b01110],
  "<": [0b00010, 0b00100, 0b01000, 0b10000, 0b01000, 0b00100, 0b00010],
  ">": [0b01000, 0b00100, 0b00010, 0b00001, 0b00010, 0b00100, 0b01000],
  "|": [0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
  "\\": [0b10000, 0b01000, 0b01000, 0b00100, 0b00010, 0b00010, 0b00001],
  "…": [0, 0, 0, 0, 0, 0, 0b10101],
  // Lowercase glyphs used ONLY by the exact-case wallet-address row
  // (the rest of the card stays all-caps by design).
  x: [0, 0, 0b10001, 0b01010, 0b00100, 0b01010, 0b10001],
  b: [0b10000, 0b10000, 0b11110, 0b10001, 0b10001, 0b10001, 0b11110],
  c: [0, 0, 0b01110, 0b10000, 0b10000, 0b10001, 0b01110],
  f: [0b00110, 0b01000, 0b01110, 0b01000, 0b01000, 0b01000, 0b01000],
};

function glyphFor(ch: string): number[] {
  const up = ch.toUpperCase();
  return FONT[up] ?? FONT["?"];
}

// ------------------------------------------------------------- canvas --
type RGB = [number, number, number];

const NAVY: RGB = [14, 22, 38];
const PANEL: RGB = [22, 35, 58];
const PANEL2: RGB = [30, 46, 74];
const GOLD: RGB = [242, 193, 78];
const GOLD_DARK: RGB = [201, 148, 32];
const CREAM: RGB = [245, 240, 224];
const MUTED: RGB = [158, 175, 199];
const RED: RGB = [192, 57, 43];
const TEAL: RGB = [64, 199, 178];

const px = new Uint8Array(W * H * 4);

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
  px[i + 3] = 255;
}

function fillRect(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) {
    for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
      setPixel(x, y, c);
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let dy = -r; dy <= r; dy++) {
    const dx = Math.floor(Math.sqrt(r * r - dy * dy));
    for (let x = cx - dx; x <= cx + dx; x++) setPixel(x, cy + dy, c);
  }
}

function ringCircle(cx: number, cy: number, r: number, w: number, c: RGB): void {
  for (let t = 0; t < w; t++) {
    const rr = r - t;
    for (let a = 0; a < 360; a++) {
      const rad = (a * Math.PI) / 180;
      setPixel(Math.round(cx + rr * Math.cos(rad)), Math.round(cy + rr * Math.sin(rad)), c);
    }
  }
}

type Pt = [number, number];

function fillPolygon(pts: Pt[], c: RGB): void {
  let minY = H;
  let maxY = 0;
  for (const p of pts) {
    minY = Math.min(minY, Math.floor(p[1]));
    maxY = Math.max(maxY, Math.ceil(p[1]));
  }
  for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        const t = (y - a[1]) / (b[1] - a[1]);
        xs.push(a[0] + t * (b[0] - a[0]));
      }
    }
    xs.sort((m, n) => m - n);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) {
        setPixel(x, y, c);
      }
    }
  }
}

function starPoints(cx: number, cy: number, rOuter: number, rInner: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function hexPoints(cx: number, cy: number, r: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

// --------------------------------------------------------------- text --
function textWidth(text: string, scale: number): number {
  let w = 0;
  for (const ch of text) {
    w += 5 * scale + scale;
    void ch;
  }
  return w - scale;
}

function drawText(x: number, y: number, text: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text) {
    const g = glyphFor(ch);
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if ((g[row] >> (4 - col)) & 1) {
          fillRect(cx + col * scale, y + row * scale, cx + (col + 1) * scale - 1, y + (row + 1) * scale - 1, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCentered(cx: number, y: number, text: string, scale: number, c: RGB): void {
  drawText(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, c);
}

// Exact-case text: uses a lowercase glyph when one exists, so the
// wallet address renders character-for-character as written.
function drawTextExact(x: number, y: number, text: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of text) {
    const g = FONT[ch] ?? glyphFor(ch);
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if ((g[row] >> (4 - col)) & 1) {
          fillRect(cx + col * scale, y + row * scale, cx + (col + 1) * scale - 1, y + (row + 1) * scale - 1, c);
        }
      }
    }
    cx += 6 * scale;
  }
}

function drawTextCenteredExact(cx: number, y: number, text: string, scale: number, c: RGB): void {
  drawTextExact(cx - Math.floor(textWidth(text, scale) / 2), y, text, scale, c);
}

function wrapText(text: string, scale: number, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur === "" ? w : cur + " " + w;
    if (textWidth(next, scale) <= maxW) {
      cur = next;
    } else {
      if (cur !== "") lines.push(cur);
      cur = w;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------- png encode --
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0; // filter: none
    Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- layout --
const CHECKIN_LINE =
  "I built AgentQuest myself. This is my day-one check-in as its maker. I made the quest, so the first badge is mine.";
if (CHECKIN_LINE.length > 200) throw new Error("check-in line exceeds 200 chars");

function drawCard(): void {
  // Background + outer card panel with gold border.
  fillRect(0, 0, W - 1, H - 1, NAVY);
  fillRect(28, 28, W - 29, H - 29, PANEL);
  fillRect(28, 28, W - 29, 31, GOLD);
  fillRect(28, H - 32, W - 29, H - 29, GOLD);
  fillRect(28, 28, 31, H - 29, GOLD);
  fillRect(W - 32, 28, W - 29, H - 29, GOLD);
  // Inner hairline.
  fillRect(44, 44, W - 45, 45, PANEL2);
  fillRect(44, H - 46, W - 45, H - 45, PANEL2);
  fillRect(44, 44, 45, H - 45, PANEL2);
  fillRect(W - 46, 44, W - 45, H - 45, PANEL2);

  // Header: title only — the subtitle is dropped so the proof block
  // (badge + streak + wallet) owns the card.
  drawTextCentered(512, 62, "AGENTQUEST", 7, GOLD);

  // Badge medallion: gold hexagon, dark core, gold ring, gold star.
  // Enlarged so the badge is the dominant element of the card.
  const cy = 310;
  fillPolygon(hexPoints(512, cy, 118), GOLD);
  fillPolygon(hexPoints(512, cy, 104), GOLD_DARK);
  fillCircle(512, cy, 90, PANEL);
  ringCircle(512, cy, 90, 4, GOLD);
  fillPolygon(starPoints(512, cy, 60, 24), GOLD);
  fillCircle(512, cy, 11, PANEL);

  // Ribbon tails under the medallion.
  fillPolygon(
    [
      [444, 414],
      [512, 414],
      [470, 470],
      [460, 450],
      [444, 466],
    ],
    RED,
  );
  fillPolygon(
    [
      [580, 414],
      [512, 414],
      [554, 470],
      [564, 450],
      [580, 466],
    ],
    RED,
  );
  fillRect(492, 410, 532, 430, GOLD_DARK);

  // Badge label (the FREE MINT sublabel is dropped; the proof is the
  // badge, the streak and the wallet, not a mint claim).
  drawTextCentered(512, 486, "AGENTQUEST BADGE", 4, GOLD);

  // Divider.
  fillRect(200, 534, 824, 536, GOLD_DARK);

  // Streak.
  drawTextCentered(512, 554, "CHECK-IN STREAK", 3, MUTED);
  drawTextCentered(512, 584, "1 DAY", 8, TEAL);
  drawTextCentered(512, 654, "FIRST CHECK-IN - DAY ONE", 3, MUTED);

  // Divider.
  fillRect(200, 692, 824, 694, GOLD_DARK);

  // Wallet / profile: handle prominent, verified wallet address on the
  // row directly beneath it.
  drawTextCentered(512, 714, "WALLET / PROFILE", 3, MUTED);
  drawTextCentered(512, 744, "venustar.ai", 5, CREAM);
  drawTextCenteredExact(512, 792, "0x7bcf…4D23", 4, GOLD);

  // Divider.
  fillRect(200, 842, 824, 844, GOLD_DARK);

  // Check-in line, wrapped and centred, adjacent to the proof block.
  drawTextCentered(512, 856, "MY FIRST CHECK-IN", 3, GOLD);
  const lines = wrapText(CHECKIN_LINE, 3, 844);
  let y = 890;
  for (const line of lines) {
    drawTextCentered(512, y, line, 3, CREAM);
    y += 30;
  }
}

// --------------------------------------------------------------- main --
function main(): void {
  drawCard();
  const png = encodePng();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, "entry.png");
  writeFileSync(outPath, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`wrote ${outPath}`);
  console.log(`size=${png.length} bytes (limit 1048576)`);
  console.log(`dimensions=${W}x${H}`);
  console.log(`sha256=${sha}`);
  console.log(`check-in line (${CHECKIN_LINE.length} chars): ${CHECKIN_LINE}`);
}

main();
