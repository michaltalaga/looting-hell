import type { AbstractMesh, DirectionalLight, HemisphericLight, Scene } from "@babylonjs/core";
import type { ArtStyle } from "../../../domain/model/artStyle";

/** Puts a style on everything the stage draws, and takes it off again. */
export interface StageStyling {
  /** Draws in this style from now on, everything already drawn included. */
  use(style: ArtStyle): void;
  /** Styles what was added since: new materials, and the meshes that stand on the board (the outline goes round them). */
  refresh(standing: readonly AbstractMesh[]): void;
  /** The board's own light was just set, for its mood: the style lights it its own way from there. */
  relight(): void;
  dispose(): void;
}

/** What a style changes: the scene, and the board's two lights, from all round and from one direction. */
export interface StageRig {
  readonly scene: Scene;
  readonly sky: HemisphericLight;
  readonly sun: DirectionalLight;
}

/** Makes the styling for a stage: the composition root chooses which. */
export type StageStylingFactory = (rig: StageRig) => StageStyling;

/** Styling that leaves everything as made. */
export const UNSTYLED: StageStylingFactory = () => ({ use: () => {}, refresh: () => {}, relight: () => {}, dispose: () => {} });
