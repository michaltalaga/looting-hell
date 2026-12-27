import type { Choice, Condition } from "../../editor/schema.ts";

/** One thing a slot offers: the pieces it puts on (their models' names), and which meshes of the body and of what is worn elsewhere they cover. */
export interface SlotChoice extends Choice {
  readonly pieces: readonly string[];
  readonly covers?: readonly string[];
  /** Whether it takes the slot's colour. */
  readonly dyed?: boolean;
  /** Pieces of other slots it changes: which model is worn in place of which. */
  readonly instead?: Readonly<Record<string, string>>;
}

/** A colour chosen for something: the key it is kept under, its label, and what it is until one is chosen. */
export interface Dye {
  readonly key: string;
  readonly label: string;
  readonly blank: string;
}

/** A place on a body that takes one thing at a time: the choices there are, the first of those offered worn until another is chosen. */
export interface Slot {
  readonly key: string;
  readonly label: string;
  readonly choices: readonly SlotChoice[];
  /** The colour its dyed choices take, on these of their meshes (`dyed` when not given). */
  readonly dye?: Dye & { readonly meshes?: readonly string[] };
  /** What decides whether this slot is there at all, mostly the choices of another that it is there for: a skull has no hair. */
  readonly onlyWith?: Condition;
  /** Whether a piece of gear may look like one of its choices, such as a breastplate: a fighter then wears that one while it carries the gear (`loadout.ts`). */
  readonly forGear?: boolean;
}

/** Slots shown together under a title, such as all that goes on a head; the figure's record keeps their choices under its key. */
export interface Section {
  readonly key: string;
  readonly label: string;
  readonly slots: readonly Slot[];
}

/** What a lasting injury leaves to be seen on whoever has it, over all they wear: a piece of the wardrobe too, but one the game puts on, never chosen. */
export interface InjuryMark {
  /** The injury's id in the ruleset. */
  readonly id: string;
  /** The piece, or, where it is made to fit what else is worn, the one for each of those pieces: the first of them that is on. */
  readonly piece: string | Readonly<Record<string, string>>;
}

/** Nothing in a slot. */
export const none = (label: string): SlotChoice => ({ id: "none", label, pieces: [], empty: true });
/** One piece, called by its own name. */
export const one = (id: string, label: string, more: Partial<SlotChoice> = {}): SlotChoice => ({ id, label, pieces: [id], ...more });
