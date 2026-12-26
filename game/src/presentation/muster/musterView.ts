import type { MusterChoiceModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";

/** What a view of the band is given while a team is picked from it. */
export interface MusterPlace {
  /** An empty part of the screen that nothing else is laid over: whoever is to be clicked stands in it. */
  readonly room: HTMLElement;
  /** Tells that the player clicked somebody. */
  readonly press: (choice: MusterChoiceModel) => void;
}

/**
 * One way of showing the band while a team is picked, such as in 3D before the gate of Hell: a provider, chosen at the
 * composition root. It makes a button of everybody, which sends them or keeps them home.
 */
export interface MusterView {
  readonly element: HTMLElement;
  /** Shows the band as it is now: who goes, who stays, and who can't go. */
  show(choices: readonly MusterChoiceModel[]): void;
  /** Has those who go set out for the mission; resolves once that has been seen, or at once where there is nothing to see. */
  setOut(): Promise<void>;
  dispose(): void;
}

export type MusterViewMaker = (setting: CampSetting, place: MusterPlace) => MusterView;
