import { optionSwitch } from "../ui/parts/optionSwitch";
import type { PieceOf } from "../ui/piece";
import { box, button, live } from "../ui/pieces";
import type { PaceChoice } from "./tellingPaces";

/** The paces side by side, the one it is told at lit, and the way straight to the end. */
export function speedsOf(pace: PaceChoice, on: { readonly chosen: () => void; readonly skip: () => void }): PieceOf<"live"> {
  const choose = (id: string) => {
    pace.choose(id);
    on.chosen();
  };
  return live(pace.listen.bind(pace), () => box({ name: "after-battle-speed" }, pace.offered.length > 1 && optionSwitch("Speed", pace.offered, pace.chosen.id, choose), button("other", { press: on.skip }, "Skip")));
}
