/** A model a 3D view shows: where its file is read, and what it is called. */
export interface ShownModel {
  readonly url: string;
  readonly label: string;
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

/** Makes a 3D view inside this element. */
export type ModelViewMaker = (host: HTMLElement) => ModelView;
