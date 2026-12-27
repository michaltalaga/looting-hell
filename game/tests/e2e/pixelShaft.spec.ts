import type { Page } from "@playwright/test";
import { PIXEL_SHAFT_FRAGMENT, STEPS } from "../../src/presentation/camp/babylon/pixelShaft.ts";
import { expect, test } from "./fixtures.ts";
import { drawnByShader } from "./shaderPage.ts";

// The light that falls on whoever rises a level, in pixel art, drawn by the game's own shader on a page of its own: it was once solid bars that hid whatever stood behind them (Michal, 2026-12-27).

/** The points along an art pixel's side, as the game draws them, and the art pixels of the picture, which holds the upright sheet of light from side to side and from the ground up. */
const ACROSS = 3;
const PICTURE = { wide: 60, high: 170 };
/** How many pictures are looked at, and how much later each is, in seconds, as at 60 pictures a second. */
const PICTURES = 20;
const FRAME = 1 / 60;
/** One step of the light, and the rounding of colours, from 0 to 255. */
const STEP = (255 * STEPS.brightest) / STEPS.count;
const ROUNDING = 2;

/** The shader as Babylon would hand it to WebGL 2: how much light it lays over each point is drawn in grey. */
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform float share;
uniform float lasted;
out vec4 colour;
vec4 laid = vec4(0.0);
vec2 vUv;
vec3 vInk;
#define gl_FragColor laid
${PIXEL_SHAFT_FRAGMENT.replace(/^varying.*$/gmu, "").replace("void main() {", "void light() {").replace(/discard;/gu, "return;")}
void main() {
  vUv = gl_FragCoord.xy / vec2(${(PICTURE.wide * ACROSS).toFixed(1)}, ${(PICTURE.high * ACROSS).toFixed(1)});
  vInk = vec3(share, lasted, 1.7);
  light();
  colour = vec4(vec3(laid.a), 1.0);
}`;

/** How much light lies over each art pixel, from 0 to 255, row by row from the ground up, in pictures one after another. */
async function lightAt(page: Page, share: number): Promise<readonly (readonly (readonly number[])[])[]> {
  const pictures = await drawnByShader(page, {
    fragment: FRAGMENT,
    wide: PICTURE.wide * ACROSS,
    high: PICTURE.high * ACROSS,
    sheet: {},
    pictures: Array.from({ length: PICTURES }, (_, picture) => ({ across: ACROSS, share, lasted: 0.5 + picture * FRAME })),
  });
  let torn = 0;
  const seen = pictures.map((points) => Array.from({ length: PICTURE.high }, (_, row) => Array.from({ length: PICTURE.wide }, (__, column) => {
    const inside = Array.from({ length: ACROSS * ACROSS }, (___, at) => points[(row * ACROSS + Math.floor(at / ACROSS)) * PICTURE.wide * ACROSS + column * ACROSS + (at % ACROSS)]!);
    if (new Set(inside).size > 1) torn += 1;
    return inside[0]!;
  })));
  expect(torn, "art pixels of more than one step").toBe(0);
  return seen;
}

/** The most that one art pixel's light differs from another's. */
const mostApart = (pairs: readonly (readonly [number, number])[]) => Math.max(...pairs.map(([one, other]) => Math.abs(one - other)));

test("light in pixel art lets through what is behind it, rises to its brightest step by step, and never flickers", async ({ page }) => {
  const pictures = await lightAt(page, 1);
  const [first] = pictures as [readonly (readonly number[])[]];
  const brightest = Math.max(...first.flat());
  expect(brightest).toBeGreaterThan(STEP * 3);
  expect(brightest).toBeLessThanOrEqual(255 / 2);
  expect(Math.max(...first.flatMap((row) => [row[0]!, row.at(-1)!]))).toBe(0);
  expect(mostApart(first.flatMap((row) => row.slice(1).map((light, column) => [light, row[column]!] as const)))).toBeLessThanOrEqual(STEP * 2 + ROUNDING);
  const later = pictures.slice(1).map((rows, picture) => mostApart(rows.flatMap((row, up) => row.map((light, column) => [light, pictures[picture]![up]![column]!] as const))));
  expect(Math.max(...later)).toBeLessThanOrEqual(STEP + ROUNDING);
});

test("where no light falls any more, nothing is drawn", async ({ page }) => {
  expect((await lightAt(page, 0)).flat(2).some((light) => light > 0)).toBe(false);
});
