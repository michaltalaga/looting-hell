import type { Child } from "./piece";

/** Somewhere that pieces of the interface are shown in, such as a page. Whatever draws them is a provider of it. */
export interface Surface {
  /** Shows these from now on. What was there and still is stays itself: it keeps the keyboard's focus, how far it is scrolled and what is open in it. */
  show(...pieces: readonly Child[]): void;
  /** The key of what has the keyboard's focus there; null while nothing with one does. */
  readonly focused: string | null;
  /** Gives the keyboard's focus to what has this key, if anything there does. */
  focusOn(key: string): void;
  remove(): void;
}

/** Where the keyboard is among what a surface shows, for a screen that takes it on to the next thing. */
export type Keyboard = Pick<Surface, "focused" | "focusOn">;
