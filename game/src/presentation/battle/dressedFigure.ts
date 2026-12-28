import type { InjuryMark } from "../../domain/model/look";
import type { FighterFigure, HeldPart, Spillage } from "./fighterFigure";
import type { FigureSource } from "./figureSource";

/** The one mesh that the pipeline joins a dressed figure's pieces into. */
export const WHOLE = "fighter";
/** What comes off those who are all bones: no blood, but splinters. */
const SPLINTERS: Spillage = { colour: "#c9bb97", wet: false };

/** The models a look draws a dressed figure from: its body with all it wears, and what it holds. */
export interface DressedModels {
  readonly body: string;
  /** All bones, under whatever it wears. */
  readonly fleshless?: boolean;
  readonly held: readonly HeldPart[];
}

/** What a look makes of its models of dressed figures: how they show lasting injuries, where they can. */
export interface DressedLooks {
  /** The address of the moves a figure has with both arms full, by its id; null for one that can carry nothing so. */
  readonly armsFullMoves?: (figureId: string) => string | null;
  readonly marks?: Readonly<Record<string, InjuryMark>>;
}

/** What the figures put together from the wardrobe's pieces are drawn as, by their ids. */
export function dressedFigures(models: Readonly<Record<string, DressedModels>>, { marks, armsFullMoves = () => null }: DressedLooks = {}): FigureSource {
  const drawn = (id: string, { body, fleshless, held }: DressedModels): FighterFigure => ({
    body,
    show: [WHOLE],
    tints: {},
    held,
    ...(fleshless ? { spills: SPLINTERS } : {}),
    ...(marks ? { marks } : {}),
    ...withMoves(armsFullMoves(id)),
  });
  // Made once: the battle works out how far each figure reaches, and keeps that by the figure.
  const figures = new Map(Object.entries(models).map(([id, made]) => [id, drawn(id, made)]));
  return (recruitId) => figures.get(recruitId) ?? null;
}

const withMoves = (armsFullMoves: string | null): Pick<FighterFigure, "armsFullMoves"> => (armsFullMoves ? { armsFullMoves } : {});
