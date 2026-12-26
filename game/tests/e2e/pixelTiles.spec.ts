import type { Page } from "@playwright/test";
import { TEXELS_GLSL } from "../../src/presentation/battle/babylon/pixel/pixelTexels.ts";
import { expect, test } from "./fixtures.ts";
import { drawnByShader } from "./shaderPage.ts";

// How pixel art shows a tiled surface seen aslant, such as a road ahead, drawn by the game's own shader on a page of its own: too fine a thing to be told from a picture of the camp.

/** The points along an art pixel's side, as the game draws them, and the art pixels of the picture. */
const ACROSS = 3;
const PICTURE = { wide: 24, high: 40 };
/** The tile: light stones with a dark joint one texel wide between their rows, every so many texels. */
const TILE = 64;
const STONE = 8;
/** How light its stones and its joints are, from 0 to 255. */
const LIGHT = 200;
const DARK = 20;
/** How many texels of a surface seen aslant an art pixel covers from its foot to its top; no round number, so that no texel's middle lies just between two of them. */
const ASLANT = 2.7183;
/** How many pictures are looked at, and how far on the viewer is in each, in texels: far less than an art pixel. */
const PICTURES = 40;
const STEP = 0.2303;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D sheet;
uniform float along;
out vec4 colour;
${TEXELS_GLSL}
void main() {
  lookAt(vec2(gl_FragCoord.x, gl_FragCoord.y * ${ASLANT.toFixed(4)}) / across + along);
  colour = vec4(tileSeen(sheet, 0, 0).rgb, 1.0);
}`;

/** For each step of the viewer, how light every point of the picture is, from 0 to 255, from the lowest row up. */
const drawnAtEachStep = (page: Page) =>
  drawnByShader(page, {
    fragment: FRAGMENT,
    wide: PICTURE.wide * ACROSS,
    high: PICTURE.high * ACROSS,
    sheet: { sheet: { wide: TILE, high: TILE, holds: "bytes", texels: Array.from({ length: TILE * TILE * 4 }, (_, at) => (at % 4 === 3 ? 255 : Math.floor(at / 4 / TILE) % STONE === 0 ? DARK : LIGHT)) } },
    pictures: Array.from({ length: PICTURES }, (_, picture) => ({ across: ACROSS, along: picture * STEP })),
  });

test("the joints between a road's stones flow evenly in pixel art, however little the viewer moves: none is missing and none jumps", async ({ page }) => {
  const pictures = await drawnAtEachStep(page);
  const wide = PICTURE.wide * ACROSS;
  const rowsOf = (points: readonly number[]) => Array.from({ length: PICTURE.high }, (_, row) => points.slice(row * ACROSS * wide, (row + 1) * ACROSS * wide));
  // Each row of art pixels is one colour from side to side and foot to top, as the joints run along it.
  for (const row of pictures.flatMap(rowsOf)) expect(new Set(row).size).toBe(1);
  const shades = pictures.map((points) => rowsOf(points).map(([shade]) => shade!));

  // As much of every picture is dark as of the tile itself.
  const rowsToStone = STONE / ASLANT;
  for (const rows of shades) {
    const whole = rows.slice(0, Math.floor(PICTURE.high / rowsToStone) * Math.round(rowsToStone));
    const dark = whole.reduce((sum, shade) => sum + (LIGHT - shade) / (LIGHT - DARK), 0) / whole.length;
    expect(dark).toBeGreaterThan(0.9 / STONE);
    expect(dark).toBeLessThan(1.1 / STONE);
  }
  // No art pixel changes by more than the share of it that a joint moved by, give or take the rounding of colours.
  const most = (LIGHT - DARK) * STEP / ASLANT + 2;
  for (const [picture, rows] of shades.slice(1).entries()) expect(Math.max(...rows.map((shade, row) => Math.abs(shade - shades[picture]![row]!)))).toBeLessThan(most);
});
