import type { FighterFigure, HeldPart, PartGrowth } from "./fighterFigure";
import type { TrialFigures } from "./trialFigure";

/** The one mesh that the pipeline joins a dressed figure's pieces into. */
const WHOLE = "fighter";

/** The models a look draws a dressed figure from: its body with all it wears, and what it holds. */
export interface DressedModels {
  readonly body: string;
  readonly held: readonly HeldPart[];
}

/** What the figures put together from the wardrobe's pieces are drawn as, by their ids; what they hold is drawn `grown` where a look needs it bigger than made. */
export function dressedFigures(models: Readonly<Record<string, DressedModels>>, grown?: PartGrowth): TrialFigures {
  const drawn = ({ body, held }: DressedModels): FighterFigure => ({ body, show: [WHOLE], tints: {}, held: grown ? held.map((part) => ({ ...part, grown })) : held });
  // Made once: the battle works out how far each figure reaches, and keeps that by the figure.
  const figures = new Map(Object.entries(models).map(([id, made]) => [id, drawn(made)]));
  return (recruitId) => figures.get(recruitId) ?? null;
}
