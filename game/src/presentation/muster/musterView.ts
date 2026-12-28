import type { MusterChoiceModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import type { Piece } from "../ui/piece";
import type { Place } from "../ui/place";

/** What a view of the band is given while a team is picked from it. */
export interface MusterPlace {
  /** The part of the screen that is left for the band: whoever is to be clicked stands in it. */
  readonly room: Place;
  /** The mission's sheet, which lies over a part of that: nobody stands behind it. */
  readonly sheet: Place;
  /** Tells that the player clicked somebody. */
  readonly press: (choice: MusterChoiceModel) => void;
}

/**
 * One way of showing the band while a team is picked, such as in 3D before the gate of Hell: a provider, chosen at the
 * composition root. It makes a button of everybody, which sends them or keeps them home.
 */
export interface MusterView {
  /** The band as it was shown last. */
  readonly piece: Piece;
  /** Shows the band as it is now: who goes, who stays, and who can't go. */
  show(choices: readonly MusterChoiceModel[]): void;
  /** Has those who go set out for the mission; resolves once that has been seen, or at once where there is nothing to see. */
  setOut(): Promise<void>;
  dispose(): void;
}

export type MusterViewMaker = (setting: CampSetting, place: MusterPlace) => MusterView;
