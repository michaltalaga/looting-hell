import type { FighterFigure, HeldPart } from "./fighterFigure";

/** What a kind of fighter is drawn as in a battle: its own model, as made; null for a kind without one. */
export type FigureSource = (recruitId: string) => FighterFigure | null;

/** A model made whole, with nothing to put on it: the meshes it is made of, and what the game puts in its hands. */
interface WholeModel {
  readonly body: string;
  readonly meshes: readonly string[];
  readonly held?: readonly HeldPart[];
  /** Its jaws and the like, as a figure has them. */
  readonly ownWeapons?: readonly string[];
}

/** The first of these that knows a kind says what it is drawn as. */
export function firstOf(...sources: readonly FigureSource[]): FigureSource {
  return (recruitId) => sources.reduce<FighterFigure | null>((found, figures) => found ?? figures(recruitId), null);
}

/** Kinds of fighters drawn as the whole models there are of them. */
export function wholeFigures(models: Readonly<Record<string, WholeModel>>): FigureSource {
  // Made once: the battle works out how far each figure reaches, and keeps that by the figure.
  const figures = new Map(Object.entries(models).map(([kind, { body, meshes, held = [], ownWeapons }]): [string, FighterFigure] => [kind, { body, show: meshes, tints: {}, held, ...(ownWeapons && { ownWeapons }) }]));
  return (recruitId) => figures.get(recruitId) ?? null;
}
