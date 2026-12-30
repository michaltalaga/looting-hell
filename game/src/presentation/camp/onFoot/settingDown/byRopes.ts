import { eased, shareOf } from "../../../../domain/shares";
import { Together } from "../carrying/together";
import { stays } from "../walking";
import type { SettingDown } from "./settingDown";

/** How deep a stretcher goes down into a grave, in metres: onto the floor of the hole's model. */
export const GRAVE_DEEP = 0.93;
/** How long it takes to go down, and the ropes to fall in after it, in seconds. */
const TAKES = { sinking: 3.4, falling: 0.45 } as const;

/** They set it down over the open grave and let it down by ropes, with whoever lies on it. */
export const BY_ROPES: SettingDown = {
  isForGood: true,
  beside: 0,
  over: 0,
  movesOf: () => [],
  doneBy(two) {
    const together = new Together(two);
    const over = together.lowers();
    together.next((_, bent) => stays(bent, TAKES.sinking));
    const down = together.lasts;
    together.standUp();
    return {
      lasts: together.lasts,
      isDownAfter: down,
      waitsAfter: null,
      at: (seconds) => ({
        stances: together.at(seconds),
        held: together.held(seconds),
        sunk: eased(shareOf(seconds, over, down)) * GRAVE_DEEP,
        roped: seconds < over ? 0 : 1 - shareOf(seconds, down, down + TAKES.falling) ** 2,
      }),
    };
  },
};
