import type { PanelView } from "./schema.ts";

/** A model a 3D view shows: where its file is read, what it is called, and the grid's cell it was made for, so a game's view can show more with it (such as what a fighter holds). */
export interface ShownModel {
  readonly url: string;
  readonly label: string;
  readonly cell?: { readonly grid: string; readonly row: string; readonly column: string };
}

/**
 * A 3D view on the page that shows one model, to be turned and looked at from every side, such as a
 * fighter a grid made. The editor knows no 3D engine: the composition root gives it the game's stage.
 */
export interface ModelView {
  /** Shows this model, or nothing. */
  show(model: ShownModel | null): void;
  dispose(): void;
}

/** Makes a 3D view inside this element, on the page of this record: what it shows can read the content and the files made from it. */
export type ModelViewMaker = (host: HTMLElement, record: PanelView) => ModelView;
