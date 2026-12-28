import { Engine } from "@babylonjs/core";

/** Phones have three or more dots to a page pixel: past two a side the eye gains nothing and the graphics card draws twice as much. */
const MOST_DOTS_A_PIXEL = 2;

/** The engine that draws a battle on the hex board, and the content editor's 3D views. */
export function webglEngine(canvas: HTMLCanvasElement): Engine {
  return new Engine(canvas, true, { stencil: true, limitDeviceRatio: MOST_DOTS_A_PIXEL }, true);
}

/** The one that draws the camp and whatever stands before the gate of Hell, with every dot a screen has. */
export function finestWebglEngine(canvas: HTMLCanvasElement): Engine {
  return new Engine(canvas, true, { stencil: true }, true);
}
