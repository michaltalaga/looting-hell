import type { AbstractMesh, ArcRotateCamera, Material, Mesh, Scene, Skeleton, Vector3 } from "@babylonjs/core";
import type { Figure } from "./figure.ts";

/** What is behind the figures, and the ground they stand on, one with it: a warm grey, light enough for dark clothes to stand out from. */
export const BACKDROP = "#6b645d";

/** Gives the meshes new on a stage what a look draws them with, each once, while its model still stands where it was made. */
export interface StageDress {
  /** A figure's own mesh, what it wears, or a thing shown by itself. */
  body(mesh: Mesh): void;
  /** A mesh of something held at a figure's bone. */
  held(mesh: Mesh): void;
  /** A mesh of a piece of scenery of this kind. */
  scenery(mesh: Mesh, kind: string): void;
  /** The material for a surface drawn by code, such as water, by its name; null where the look has none. */
  surface(name: string): Material | null;
}

/** The bones of a figure on a stage, and the figure as it was made, for a look that draws some of it itself. */
export interface StandingBody {
  readonly skeleton: Skeleton;
  readonly figure: Figure;
}

/** What stands on a stage: every mesh drawn, those of them that lie flat and cast no shadow, and the bodies of the figures among it. */
export interface Standing {
  readonly meshes: readonly AbstractMesh[];
  readonly surfaces: readonly AbstractMesh[];
  readonly bodies: readonly StandingBody[];
}

/** How a stage draws what stands on it: lit smooth, as pixel art, or another way. It also lights it and gives it ground to stand on. */
export interface StageLook extends StageDress {
  /** What stands on the stage from now on. */
  show(standing: Standing): void;
  /** Draws a frame, as the stage's camera sees it. */
  draw(): void;
  /** Where a spot of the stage is on a canvas this many page pixels wide and high, from its top left. */
  spotOf(at: Vector3, width: number, height: number): { readonly x: number; readonly y: number };
  dispose(): void;
}

/** Makes a look for a stage's scene and the camera its user moves. */
export type StageLookFactory = (scene: Scene, camera: ArcRotateCamera) => StageLook;
