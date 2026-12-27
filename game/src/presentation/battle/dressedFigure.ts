import type { InjuryMark } from "../../domain/model/look";
import type { FighterFigure, HeldPart, PartGrowth, Spillage } from "./fighterFigure";
import type { TrialFigures } from "./trialFigure";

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

/** What a look makes of its models of dressed figures: how much bigger than made it draws what they hold, and how they show lasting injuries, where they can. */
export interface DressedLooks {
  readonly grown?: PartGrowth;
  readonly marks?: Readonly<Record<string, InjuryMark>>;
}

/** What the figures put together from the wardrobe's pieces are drawn as, by their ids. */
export function dressedFigures(models: Readonly<Record<string, DressedModels>>, { grown, marks }: DressedLooks = {}): TrialFigures {
  const drawn = ({ body, fleshless, held }: DressedModels): FighterFigure => ({
    body,
    show: [WHOLE],
    tints: {},
    // What is shot is as long as its weapon is drawn for: it only grows thicker.
    held: grown ? held.map((part) => ({ ...part, grown: part.loaded ? { ...grown, longest: 0 } : grown })) : held,
    ...(fleshless ? { spills: SPLINTERS } : {}),
    ...(marks ? { marks } : {}),
  });
  // Made once: the battle works out how far each figure reaches, and keeps that by the figure.
  const figures = new Map(Object.entries(models).map(([id, made]) => [id, drawn(made)]));
  return (recruitId) => figures.get(recruitId) ?? null;
}
