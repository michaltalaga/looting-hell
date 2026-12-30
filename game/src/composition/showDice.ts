import type { RandomSource } from "../domain/ports/randomSource";
import { isAutomated } from "../presentation/dom/automatedBrowser";

/** Dice for what is only seen or heard, such as which take of a sound: it changes nothing in the game, whose own dice have to roll the same again. */
export const SHOW_DICE: RandomSource = { next: () => Math.random() };
const ALWAYS_THE_SAME: RandomSource = { next: () => 0 };

/** The same, but for a browser that a program drives, whose pictures are compared with earlier ones. */
export const showDice = (navigator: Parameters<typeof isAutomated>[0]): RandomSource => (isAutomated(navigator) ? ALWAYS_THE_SAME : SHOW_DICE);

/** Dice for the drolleries, of which none turns up by itself where a program drives the browser: a test switches on the one it is about. */
export const whims = (navigator: Parameters<typeof isAutomated>[0]): RandomSource | null => (isAutomated(navigator) ? null : SHOW_DICE);
