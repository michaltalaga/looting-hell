import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { SoundSetting } from "./soundSetting";

/** What the player chooses one of is told apart by an id. */
export interface Choice {
  readonly id: string;
}

export interface NamedChoice extends Choice {
  readonly name: string;
}

/** A look to choose: its name, and a picture in it if there is one. */
export interface LookChoice extends NamedChoice {
  readonly picture: string | null;
}

/** An option that is one of a few: what there is to choose from, what is chosen now, and the way to choose another, of which whoever listens is told. */
export interface OneOf<Each extends Choice> {
  readonly offered: readonly Each[];
  readonly chosen: Each;
  choose(id: string): void;
  listen(listener: (chosen: Each) => void): Unsubscribe;
}

/** How the whole game is drawn, such as in ordinary 3D or as pixel art, for whoever draws in it but doesn't choose it. */
export type GameLook = Pick<OneOf<Choice>, "chosen" | "listen">;

/** What a page lets the player set to their liking. */
export interface OfferedOptions {
  /** How the whole game is drawn: one choice for every screen. None on a page that has looks of its own, as the trial battle does. */
  readonly look?: OneOf<LookChoice>;
  /** How fast fighters move in battle. */
  readonly pace: OneOf<NamedChoice>;
  /** How fighters get about in battles, from the next one on. None in the middle of a battle, as it goes on as it began. */
  readonly movement?: OneOf<NamedChoice>;
  /** How large the mouse's cursor is. */
  readonly cursorSize: OneOf<NamedChoice>;
  /** Whether how the player plays may be recorded. None where it never is, as where a program drives the browser. */
  readonly recording?: OneOf<NamedChoice>;
  readonly sound: SoundSetting;
}
