import { Together } from "../carrying/together";
import type { SettingDown } from "./settingDown";

/** They set it down on its feet and let go: whoever lies on it gets up from there when they will. */
export const ON_THE_GROUND: SettingDown = {
  isForGood: false,
  beside: 0,
  over: 0,
  movesOf: () => [],
  doneBy(two) {
    const together = new Together(two);
    const isDownAfter = together.lowers();
    together.standUp();
    return { lasts: together.lasts, isDownAfter, waitsAfter: null, at: (seconds) => ({ stances: together.at(seconds), held: together.held(seconds) }) };
  },
};
