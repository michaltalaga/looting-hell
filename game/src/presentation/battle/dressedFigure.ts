import type { FighterFigure, HeldPart, PartGrowth, Spillage } from "./fighterFigure";
import type { TrialFigures } from "./trialFigure";

/** The one mesh that the pipeline joins a dressed figure's pieces into. */
const WHOLE = "fighter";
/** What comes off those who are all bones: no blood, but splinters. */
const SPLINTERS: Spillage = { colour: "#c9bb97", wet: false };

/** The models a look draws a dressed figure from: its body with all it wears, and what it holds. */
export interface DressedModels {
  readonly body: string;
  /** All bones, under whatever it wears. */
  readonly fleshless?: boolean;
  readonly held: readonly HeldPart[];
}

/** What the figures put together from the wardrobe's pieces are drawn as, by their ids; what they hold is drawn `grown` where a look needs it bigger than made. */
export function dressedFigures(models: Readonly<Record<string, DressedModels>>, grown?: PartGrowth): TrialFigures {
  const drawn = ({ body, fleshless, held }: DressedModels): FighterFigure => ({ body, show: [WHOLE], tints: {}, held: grown ? held.map((part) => ({ ...part, grown })) : held, ...(fleshless ? { spills: SPLINTERS } : {}) });
  // Made once: the battle works out how far each figure reaches, and keeps that by the figure.
  const figures = new Map(Object.entries(models).map(([id, made]) => [id, drawn(made)]));
  return (recruitId) => figures.get(recruitId) ?? null;
}
