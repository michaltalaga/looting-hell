import type { Material, Mesh, Scene } from "@babylonjs/core";
import type { LiquidKind, PropKind } from "../../../domain/model/battlefield";
import type { SurfaceName } from "./shapeBuilder";

/** How the board's scenery looks: plain colours, textures, or whatever a new look brings. */
export interface SceneryLook {
  /** The material a stand-in's surface is drawn with; a glow takes its colour. */
  material(surface: SurfaceName, glow: string | null): Material;
  /**
   * Readies a model's mesh, of a prop of this kind, for this look, going by the name of its own material:
   * the look may draw it with a material of its own, and give it what that needs (texture coordinates), or leave it.
   */
  dress(mesh: Mesh, kind: PropKind): void;
  /** The material a liquid is drawn with, for the meshes a `LiquidView` makes. */
  liquid(kind: LiquidKind): Material;
}

/** How the whole board looks: its scenery, and the ground under it. */
export interface SurfaceLook extends SceneryLook {
  /** The material a patch of ground of this kind (a road) is drawn with, its texture coordinates in metres; null keeps the patch's plain colour. */
  ground(kind: string): Material | null;
}

/** Makes the look for a scene: the composition root chooses which. */
export type SurfaceLookFactory = (scene: Scene) => SurfaceLook;
