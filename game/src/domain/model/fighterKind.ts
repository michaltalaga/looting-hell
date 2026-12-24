import type { FighterLook } from "./look";

/** A kind of fighter as a battle meets it: what it is called, and what it may be drawn as. */
export interface FighterKind {
  readonly id: string;
  readonly name: string;
  /** The dressed figure it is drawn as, by its id; without one, it is put together as its look says. */
  readonly figure?: string | null;
  /** How it is put together where no figure of its own is drawn. */
  readonly look?: FighterLook;
}

/** The kinds of fighter that one side of a battle may field. */
export interface FighterKinds {
  readonly id: string;
  readonly recruits: readonly FighterKind[];
}
