import type { Fate } from "../../application/view/viewModel";

/** What happens on the screen after a battle, for whoever wants to go along with it, such as with a sound. */
export type AfterBattleMoment =
  /** Everybody who fought comes out of the dark. */
  | { readonly type: "opened" }
  /** The player asked for a fallen fighter's fate, which is shown after this many seconds. */
  | { readonly type: "fateAwaited"; readonly seconds: number }
  | { readonly type: "fateRevealed"; readonly fate: Fate }
  | { readonly type: "closed" };

export type AfterBattleListener = (moment: AfterBattleMoment) => void;
