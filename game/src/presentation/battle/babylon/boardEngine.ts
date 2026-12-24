import { Engine } from "@babylonjs/core";

/** Phones have three or more dots to a page pixel: past two a side the eye gains nothing and the graphics card draws twice as much. */
const MOST_DOTS_A_PIXEL = 2;

/** The engine that draws a battle on the hex board, and the content editor's 3D views. */
export function boardEngine(canvas: HTMLCanvasElement): Engine {
  return new Engine(canvas, true, { stencil: true, limitDeviceRatio: MOST_DOTS_A_PIXEL }, true);
}
