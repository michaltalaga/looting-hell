// Minimal PNG encoder for 8-bit grey or RGB images, using Node's built-in zlib.
// Each row gets the PNG filter that predicts it best, which roughly halves the
// size of noisy procedural textures compared to no filtering.

import { deflateSync } from "node:zlib";

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const COLOR_TYPE = { 1: 0, 3: 2 }; // channels → PNG colour type (grey, RGB)
// Level 9 is ~10x slower than 6 for ~4% smaller files; worth it, as players download them.
const DEFLATE_LEVEL = 9;

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

/** Writes the best-predicted filtered version of one row into `out` (filter byte first). */
function filterRow(row, prev, bpp, out, scratch) {
  let best = Infinity;
  for (let type = 0; type <= 4; type++) {
    let cost = 0;
    for (let i = 0; i < row.length; i++) {
      const a = i >= bpp ? row[i - bpp] : 0;
      const b = prev ? prev[i] : 0;
      const c = prev && i >= bpp ? prev[i - bpp] : 0;
      const pred = type === 0 ? 0 : type === 1 ? a : type === 2 ? b : type === 3 ? (a + b) >> 1 : paeth(a, b, c);
      const v = (row[i] - pred) & 0xff;
      scratch[i] = v;
      cost += v < 128 ? v : 256 - v;
    }
    if (cost < best) {
      best = cost;
      out[0] = type;
      out.set(scratch, 1);
    }
  }
}

/**
 * @param {number} width
 * @param {number} height
 * @param {1 | 3} channels
 * @param {Uint8Array} pixels row-major, top row first
 * @returns {Buffer}
 */
export function encodePng(width, height, channels, pixels) {
  const stride = width * channels;
  const filtered = Buffer.alloc((stride + 1) * height);
  const scratch = new Uint8Array(stride);
  const out = new Uint8Array(stride + 1);
  for (let y = 0; y < height; y++) {
    const row = pixels.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null;
    filterRow(row, prev, channels, out, scratch);
    filtered.set(out, y * (stride + 1));
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per channel
  header[9] = COLOR_TYPE[channels];
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(filtered, { level: DEFLATE_LEVEL })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
