import type { Page } from "@playwright/test";
import { KIND, KIND_WORTH, PRESSED_FRAGMENT, SHADOW_ACROSS } from "../../src/presentation/battle/babylon/pixel/pixelShaders.ts";
import { expect, test } from "./fixtures.ts";
import { drawnByShader } from "./shaderPage.ts";

// Where pixel art shows a shadow, drawn by the game's own shader on a page of its own: a shadow on ground out of sight once lay as a dark shape over whatever hid that ground (Michal, 2026-12-26: "I don't know where some of these shadows come from").

/** The picture's size, in art pixels. */
const PICTURE = { wide: 4, high: 12 };
/** How far off what the lowest row of the picture shows is, in metres. */
const NEAREST = 20;

/** The shader as Babylon would hand it to WebGL 2, over a shadow that covers the picture, on ground that lies `rise` metres further off with each art pixel up. */
const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform float behind;
uniform float rise;
out vec4 colour;
#define gl_FragColor colour
float vAbove = 1.0;
float vDeep;
${PRESSED_FRAGMENT.replace(/^varying.*$/gmu, "").replace("void main() {", `void main() {\n  vDeep = ${NEAREST.toFixed(1)} + behind + rise * (gl_FragCoord.y / ${SHADOW_ACROSS.toFixed(1)} - 0.5);`)}`;

/** How much of a shadow is seen, from 0 to 1, that falls this far behind the ground that shows. */
async function seen(page: Page, { behind, rise }: { readonly behind: number; readonly rise: number }): Promise<number> {
  const depthAt = (row: number) => KIND.ground * KIND_WORTH + NEAREST + rise * row;
  const art = Array.from({ length: PICTURE.wide * PICTURE.high }, (_, at) => [0, 0, 0, depthAt(Math.floor(at / PICTURE.wide))]).flat();
  const [points = []] = await drawnByShader(page, {
    fragment: FRAGMENT,
    wide: PICTURE.wide * SHADOW_ACROSS,
    high: PICTURE.high * SHADOW_ACROSS,
    sheet: { art: { ...PICTURE, holds: "floats", texels: art } },
    pictures: [{ behind, rise }],
  });
  return points.filter((red) => red > 0).length / points.length;
}

test("a shadow in pixel art lies on the ground that shows, however flat it is seen, and never on what hides the ground it falls on", async ({ page }) => {
  for (const rise of [0.05, 0.5, 4]) expect(await seen(page, { behind: 0, rise })).toBe(1);
  expect(await seen(page, { behind: 0.3, rise: 0.05 })).toBe(1);
  for (const behind of [2, 10, -2]) expect(await seen(page, { behind, rise: 0.05 })).toBe(0);
});
