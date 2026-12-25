import type { Choice, ChoiceOption } from "../../application/options/choiceOption";

/** How fast all that follows a battle is told. */
export interface TellingPace extends Choice {
  /** How many times as fast as usual. */
  readonly times: number;
}

export const USUAL_PACE: TellingPace = { id: "usual", times: 1 };
/** For a player in a hurry. */
export const FASTER_PACE: TellingPace = { id: "faster", times: 2.5 };
export const TELLING_PACES: readonly TellingPace[] = [USUAL_PACE, FASTER_PACE];

/** The pace the player chose last, kept for the next battle. */
export type PaceChoice = Pick<ChoiceOption<TellingPace>, "chosen" | "choose">;
