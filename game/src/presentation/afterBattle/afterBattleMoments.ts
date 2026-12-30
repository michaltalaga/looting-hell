import type { Fate } from "../../application/view/viewModel";

/** What happens on the screen after a battle, for whoever wants to go along with it, such as with a sound. */
export type AfterBattleMoment =
  /** Everybody who fought comes out of the dark. */
  | { readonly type: "opened" }
  /** A heart beats once: the beats come faster and faster while a fate is awaited, stop as somebody dies, and calm down for one who lives. */
  | { readonly type: "heartBeats" }
  /** A fate is seen to befall a fallen fighter, before a word of it. */
  | { readonly type: "fateBefalls"; readonly fate: Fate }
  /** It is put into words. */
  | { readonly type: "fateRevealed"; readonly fate: Fate }
  /** Hell's customs stamp that there is nothing to declare. */
  | { readonly type: "declarationStamped" }
  /** Something the band carried out is thrown onto the pile. */
  | { readonly type: "findThrownDown"; readonly isLarge: boolean }
  /** Some loot falls into the chest: gold, or a thing the mission was paid with. */
  | { readonly type: "lootLands"; readonly isCoin: boolean }
  | { readonly type: "levelReached" }
  | { readonly type: "closed" };

export type AfterBattleListener = (moment: AfterBattleMoment) => void;
