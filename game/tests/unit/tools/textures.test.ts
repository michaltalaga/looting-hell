import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { SurfaceTexture } from "../../../src/presentation/battle/babylon/surfaceTextures";
import { SURFACE_TEXTURES, TEXTURE_MAPS, textureFile } from "../../../src/presentation/battle/babylon/surfaceTextures";
import { BAKED_FOLDER, BAKED_LIST, sourceHash } from "../../../tools/textures/bake";
import { bakeTexture } from "../../../tools/textures/catalogue";
import type { Cells } from "../../../tools/textures/noise";
import { fbm, seededStream, stretchedFbm, valueNoise, voronoi } from "../../../tools/textures/noise";
import { encodePng } from "../../../tools/textures/png";
import type { Sampler } from "../../../tools/textures/samplers";
import { surfaceMaps } from "../../../tools/textures/surfaceMaps";

const TEXTURES = Object.keys(SURFACE_TEXTURES) as SurfaceTexture[];
const RGB = 3;

describe("noise", () => {
  it("repeats: one edge of a texture's square meets the other", () => {
    expect(valueNoise(0.3, 7.6, 4, 8, 1)).toBeCloseTo(valueNoise(4.3, -0.4, 4, 8, 1));
    expect(fbm(0, 0.37, 6, 4, 2)).toBeCloseTo(fbm(1, 0.37, 6, 4, 2));
    expect(stretchedFbm(0.2, 0, 2, 48, 4, 3)).toBeCloseTo(stretchedFbm(0.2, 1, 2, 48, 4, 3));
    const cells = (u: number): Cells => voronoi(u, 0.4, 7, 5, 1, { nearest: 0, second: 0, id: 0 });
    expect(cells(0.001).id).toBe(cells(1.001).id);
    expect(cells(0.001).nearest).toBeCloseTo(cells(1.001).nearest);
  });

  it("gives the same stream for the same seed, and another for another", () => {
    const [a, b, c] = [seededStream(9), seededStream(9), seededStream(10)];
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
  });
});

describe("surface maps", () => {
  const sloped = (height: (u: number, v: number) => number): Sampler => (u, v, sample) => Object.assign(sample, { height: height(u, v), r: 0.5, g: 0.5, b: 0.5 });
  const pixel = (map: Uint8Array, size: number, x: number, y: number) => Array.from(map.subarray((y * size + x) * RGB, (y * size + x + 1) * RGB));

  it("face straight out where the surface is flat, and away from where it rises", () => {
    const size = 8;
    expect(pixel(surfaceMaps(size, 2, 0.01, sloped(() => 0.5)).normal, size, 3, 3)).toEqual([128, 128, 255]);
    // Rising across, the surface faces back across; rising up, it faces down.
    const [acrossRed] = pixel(surfaceMaps(size, 2, 0.01, sloped((u) => u)).normal, size, 3, 3);
    const [, upGreen] = pixel(surfaceMaps(size, 2, 0.01, sloped((_, v) => v)).normal, size, 3, 3);
    expect(acrossRed).toBeLessThan(128);
    expect(upGreen).toBeLessThan(128);
  });

  it("put the top of the surface in the image's top row", () => {
    const size = 4;
    const maps = surfaceMaps(size, 2, 0.01, (_, v, sample) => Object.assign(sample, { height: 0, r: v, g: v, b: v }));
    expect(pixel(maps.albedo, size, 0, 0)[0]).toBeGreaterThan(pixel(maps.albedo, size, 0, size - 1)[0] as number);
  });

  it("tile: every texture's edges meet without a seam, side to side and top to bottom", () => {
    const size = 64;
    for (const texture of TEXTURES) {
      const { albedo } = bakeTexture(texture, size);
      const at = (x: number, y: number, channel: number) => albedo[(y * size + x) * RGB + channel] as number;
      /** How much one column (or row) differs from another, over the whole texture. */
      const step = (from: number, to: number, columns: boolean) => {
        let sum = 0;
        for (let along = 0; along < size; along += 1) for (let channel = 0; channel < RGB; channel += 1) sum += Math.abs(columns ? at(from, along, channel) - at(to, along, channel) : at(along, from, channel) - at(along, to, channel));
        return sum;
      };
      for (const columns of [true, false]) {
        const typical = Array.from({ length: size - 1 }, (_, line) => step(line, line + 1, columns)).sort((a, b) => a - b);
        expect(step(size - 1, 0, columns), `${texture}, ${columns ? "side to side" : "top to bottom"}`).toBeLessThanOrEqual(typical[Math.floor(typical.length * 0.9)] as number);
      }
    }
  });
});

describe("png", () => {
  /** Reads back an 8-bit RGB PNG made by encodePng: its size and pixels. */
  function decode(png: Buffer): { width: number; height: number; pixels: Uint8Array } {
    expect(Array.from(png.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const width = png.readUInt32BE(16);
    const height = png.readUInt32BE(20);
    const idatLength = png.readUInt32BE(33);
    expect(png.subarray(37, 41).toString("ascii")).toBe("IDAT");
    const raw = inflateSync(png.subarray(41, 41 + idatLength));
    const stride = width * RGB;
    const pixels = new Uint8Array(stride * height);
    for (let y = 0; y < height; y += 1) {
      const filter = raw[y * (stride + 1)] as number;
      for (let index = 0; index < stride; index += 1) {
        const left = index >= RGB ? (pixels[y * stride + index - RGB] as number) : 0;
        const up = y > 0 ? (pixels[(y - 1) * stride + index] as number) : 0;
        const upLeft = y > 0 && index >= RGB ? (pixels[(y - 1) * stride + index - RGB] as number) : 0;
        const guess = left + up - upLeft;
        const paeth = Math.abs(guess - left) <= Math.abs(guess - up) && Math.abs(guess - left) <= Math.abs(guess - upLeft) ? left : Math.abs(guess - up) <= Math.abs(guess - upLeft) ? up : upLeft;
        const predicted = [0, left, up, (left + up) >> 1, paeth][filter] as number;
        pixels[y * stride + index] = ((raw[y * (stride + 1) + 1 + index] as number) + predicted) & 0xff;
      }
    }
    return { width, height, pixels };
  }

  it("holds the image's size and every pixel, whichever filter each row took", () => {
    const random = seededStream(4);
    // Flat rows, smooth rows and noisy rows, so each filter has a row it suits.
    const pixels = Uint8Array.from({ length: 7 * 6 * RGB }, (_, index) => (index < 40 ? 9 : index < 80 ? index * 3 : Math.floor(random() * 256)));
    const decoded = decode(encodePng(7, 6, pixels));
    expect(decoded.width).toBe(7);
    expect(decoded.height).toBe(6);
    expect(Array.from(decoded.pixels)).toEqual(Array.from(pixels));
  });
});

describe("the baked textures", () => {
  it("were made from the sources as they are: run npm run bake:textures after changing them", () => {
    const baked = JSON.parse(readFileSync(BAKED_LIST, "utf8")) as { sourceHash: string; files: string[] };
    expect(baked.sourceHash).toBe(sourceHash());
    expect(baked.files.sort()).toEqual(TEXTURES.flatMap((texture) => TEXTURE_MAPS.map((map) => textureFile(texture, map))).sort());
    for (const file of baked.files) expect(existsSync(join(BAKED_FOLDER, file))).toBe(true);
  });
});
