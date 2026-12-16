// A small PNG encoder for 8-bit RGB images, on Node's own zlib. Each row gets the PNG filter that
// predicts it best, which about halves the size of noisy procedural textures.

import { deflateSync } from "node:zlib";

const SIGNATURE = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RGB = 3;
const RGB_COLOUR_TYPE = 2;
const BITS_PER_CHANNEL = 8;
/** Level 9 takes about ten times as long as 6 for files about 4% smaller: worth it, as players download them. */
const DEFLATE_LEVEL = 9;
/** PNG's row filters: none, left, up, average, Paeth. */
const FILTERS = 5;

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index;
  for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  return crc >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (CRC_TABLE[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function paeth(left: number, up: number, upLeft: number): number {
  const guess = left + up - upLeft;
  const [toLeft, toUp, toUpLeft] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - upLeft)];
  return toLeft <= toUp && toLeft <= toUpLeft ? left : toUp <= toUpLeft ? up : upLeft;
}

function predict(filter: number, left: number, up: number, upLeft: number): number {
  if (filter === 1) return left;
  if (filter === 2) return up;
  if (filter === 3) return (left + up) >> 1;
  if (filter === 4) return paeth(left, up, upLeft);
  return 0;
}

/** The row filtered the way that leaves the smallest differences, with the filter's number first. */
function filteredRow(row: Uint8Array, previous: Uint8Array | null): Uint8Array {
  let best = new Uint8Array(row.length + 1);
  let bestCost = Infinity;
  for (let filter = 0; filter < FILTERS; filter += 1) {
    const out = new Uint8Array(row.length + 1);
    out[0] = filter;
    let cost = 0;
    for (let index = 0; index < row.length; index += 1) {
      const left = index >= RGB ? (row[index - RGB] as number) : 0;
      const up = previous ? (previous[index] as number) : 0;
      const upLeft = previous && index >= RGB ? (previous[index - RGB] as number) : 0;
      const difference = ((row[index] as number) - predict(filter, left, up, upLeft)) & 0xff;
      out[index + 1] = difference;
      cost += difference < 128 ? difference : 256 - difference;
    }
    if (cost < bestCost) [best, bestCost] = [out, cost];
  }
  return best;
}

/** A PNG file of an RGB image whose pixels run a row at a time from the top. */
export function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const stride = width * RGB;
  const rows = Array.from({ length: height }, (_, y) => filteredRow(pixels.subarray(y * stride, (y + 1) * stride), y > 0 ? pixels.subarray((y - 1) * stride, y * stride) : null));
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = BITS_PER_CHANNEL;
  header[9] = RGB_COLOUR_TYPE;
  return Buffer.concat([SIGNATURE, chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(rows), { level: DEFLATE_LEVEL })), chunk("IEND", new Uint8Array())]);
}
