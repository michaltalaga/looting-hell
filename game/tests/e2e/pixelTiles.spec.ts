import type { Page } from "@playwright/test";
import { TEXELS_GLSL } from "../../src/presentation/battle/babylon/pixel/pixelTexels.ts";
import { expect, test } from "./fixtures.ts";

// How pixel art shows a tiled surface seen aslant, such as a road ahead, drawn by the game's own shader on a page of its own: too fine a thing to be told from a picture of the camp.

/** The points along an art pixel's side, as the game draws them, and the art pixels of the picture. */
const ACROSS = 3;
const PICTURE = { wide: 24, high: 40 };
/** The tile: light stones with a dark joint one texel wide between their rows, every so many texels. */
const TILE = 64;
const STONE = 8;
/** How many texels of a surface seen aslant an art pixel covers from its foot to its top; no round number, so that no texel's middle lies just between two of them. */
const ASLANT = 2.7183;
/** How many pictures are looked at, and how far on the viewer is in each, in texels: far less than an art pixel. */
const PICTURES = 40;
const STEP = 0.2303;

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }`;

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
async function drawnAtEachStep(page: Page): Promise<readonly (readonly number[])[]> {
  return page.evaluate(({ vertex, fragment, wide, high, across, tile, stone, pictures, step }) => {
    const canvas = new OffscreenCanvas(wide, high);
    const gl = canvas.getContext("webgl2")!;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "");
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    const texels = Uint8Array.from({ length: tile * tile * 4 }, (_, at) => (at % 4 === 3 ? 255 : Math.floor(at / 4 / tile) % stone === 0 ? 20 : 200));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, tile, tile, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.uniform1f(gl.getUniformLocation(program, "across"), across);
    return Array.from({ length: pictures }, (_, picture) => {
      gl.uniform1f(gl.getUniformLocation(program, "along"), picture * step);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const points = new Uint8Array(wide * high * 4);
      gl.readPixels(0, 0, wide, high, gl.RGBA, gl.UNSIGNED_BYTE, points);
      return Array.from({ length: wide * high }, (_none, point) => points[point * 4]!);
    });
  }, { vertex: VERTEX, fragment: FRAGMENT, wide: PICTURE.wide * ACROSS, high: PICTURE.high * ACROSS, across: ACROSS, tile: TILE, stone: STONE, pictures: PICTURES, step: STEP });
}

test("each joint between a road's stones shows once in pixel art, however little the viewer moves", async ({ page }) => {
  const pictures = await drawnAtEachStep(page);
  const wide = PICTURE.wide * ACROSS;
  for (const points of pictures) {
    // Each row of art pixels is one colour from side to side and foot to top, as the joints run along it.
    const rows = Array.from({ length: PICTURE.high }, (_, row) => new Set(points.slice(row * ACROSS * wide, (row + 1) * ACROSS * wide)));
    expect(rows.filter((colours) => colours.size > 1)).toHaveLength(0);
    const shades = rows.map(([shade]) => shade!);
    const between = (Math.min(...shades) + Math.max(...shades)) / 2;
    const joints = shades.flatMap((shade, row) => (shade < between ? [row] : []));
    const gaps = joints.slice(1).map((row, joint) => row - joints[joint]!);
    expect(joints.length).toBeGreaterThanOrEqual(Math.floor(PICTURE.high * ASLANT / STONE));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(Math.floor(STONE / ASLANT));
    expect(Math.max(...gaps)).toBeLessThanOrEqual(Math.ceil(STONE / ASLANT));
  }
});
