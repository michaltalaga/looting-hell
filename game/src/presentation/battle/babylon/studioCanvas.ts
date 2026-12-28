import { Engine } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";

/** Something to draw on, and what is drawn there as a picture's address. */
export interface StudioCanvas {
  readonly engine: AbstractEngine;
  readonly picture: () => string;
  /** Copies what is drawn there onto another canvas, which becomes as large. */
  readonly copyTo: (canvas: HTMLCanvasElement) => void;
  /** Makes it this many points wide and high, for the next picture. */
  readonly resize: (width: number, height: number) => void;
}

/** Makes something to draw on, this many points wide and high, that keeps what was drawn. */
export type StudioCanvasFactory = (width: number, height: number) => StudioCanvas;

/** A canvas nobody sees, drawn on with WebGL, to take pictures of models with. */
export const webglStudioCanvas: StudioCanvasFactory = (width, height) => {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, stencil: true });
  const copyTo = (onto: HTMLCanvasElement) => {
    Object.assign(onto, { width: canvas.width, height: canvas.height });
    onto.getContext("2d")?.drawImage(canvas, 0, 0);
  };
  return { engine, picture: () => canvas.toDataURL("image/png"), copyTo, resize: (wide, high) => void engine.setSize(wide, high) };
};
