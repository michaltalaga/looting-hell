import type { Choice, ChoiceOption } from "../../application/options/choiceOption";

/** How fast all that follows a battle is told. */
export interface TellingPace extends Choice {
  readonly name: string;
  /** How many times as fast as usual. */
  readonly times: number;
}

export const USUAL_PACE: TellingPace = { id: "usual", name: "Normal", times: 1 };
/** The usual one, and one for a player in a hurry. */
export const TELLING_PACES: readonly TellingPace[] = [USUAL_PACE, { id: "faster", name: "Faster", times: 2.5 }];

/** The paces to choose from, and the one the player chose last, kept for the next battle. */
export type PaceChoice = Pick<ChoiceOption<TellingPace>, "offered" | "chosen" | "choose">;
