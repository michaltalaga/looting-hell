import type { AbstractMesh, Scene } from "@babylonjs/core";

/** A way of drawing the battlefield: the textures its surfaces wear, and how light and edges are drawn. Only for show. */
export interface ArtStyle {
  readonly id: string;
  readonly name: string;
  /** The address of a picture painted in the style, shown where it is chosen; null for none. */
  readonly picture: string | null;
  /** The address of the texture each surface wears, by the name of its material (skin, linen, plaster, road…); a surface not named keeps its own. */
  readonly textures: Readonly<Record<string, string>>;
  /** Light falls in this many flat steps, as in a cartoon; 0 keeps it smooth. */
  readonly lightSteps: number;
  /** The dark line drawn round fighters and scenery: its width in metres, 0 for none. */
  readonly outline: number;
}

/** The look the battlefield's own models and textures give it, with nothing changed. */
export const AS_MADE: ArtStyle = { id: "as-made", name: "As made", picture: null, textures: {}, lightSteps: 0, outline: 0 };

/** Puts a style on everything the stage draws, and takes it off again. */
export interface StageStyling {
  /** Draws in this style from now on, everything already drawn included. */
  use(style: ArtStyle): void;
  /** Styles what was added since: new materials, and the meshes that stand on the board (the outline goes round them). */
  refresh(standing: readonly AbstractMesh[]): void;
  dispose(): void;
}

/** Makes the styling for a scene: the composition root chooses which. */
export type StageStylingFactory = (scene: Scene) => StageStyling;

/** Styling that leaves everything as made. */
export const UNSTYLED: StageStylingFactory = () => ({ use: () => {}, refresh: () => {}, dispose: () => {} });
