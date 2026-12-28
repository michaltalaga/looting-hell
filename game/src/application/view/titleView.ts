import type { Unsubscribe } from "../../domain/ports/eventBus";

/** Where the title screen is: playing its opening, or showing its menu, which the opening leads to by itself. */
export type TitleStage = "intro" | "menu";

/** What the player (or the opening's end) did, as the view reports it. */
export type TitleInput =
  | { readonly type: "introDone" }
  | { readonly type: "press" }
  | { readonly type: "move"; readonly by: number }
  | { readonly type: "point"; readonly index: number }
  | { readonly type: "turn"; readonly by: number }
  | { readonly type: "choose"; readonly index?: number };

/** What just happened, for the view to animate and the controller to act on. */
export type TitleCue =
  | { readonly type: "skipped" }
  | { readonly type: "opened"; readonly index: number }
  | { readonly type: "moved"; readonly index: number }
  | { readonly type: "turned"; readonly index: number; readonly by: number }
  | { readonly type: "chosen"; readonly index: number };

/** What a menu entry does. */
export type TitleEntryId = "campaign" | "options" | "account" | "style";

export interface TitleEntryModel {
  readonly id: TitleEntryId;
  readonly label: string;
  /** A current setting shown beside the label, such as the title screen's name. */
  readonly value: string | null;
}

export interface TitleViewModel {
  /** Which title screen to draw. */
  readonly styleId: string;
  readonly stage: TitleStage;
  readonly selected: number;
  readonly entries: readonly TitleEntryModel[];
  /** Which release of the game this is, as the player reads it. */
  readonly release: string;
}

/** The game's options, opened over the screen the player is on. */
export interface OptionsView {
  open(): void;
}

/** The presentation interface for the game's title screen. */
export interface TitleView {
  render(model: TitleViewModel): void;
  /** Plays what just happened, such as a choice's flourish. */
  cue(cue: TitleCue): void;
  onInput(listener: (input: TitleInput) => void): Unsubscribe;
}
