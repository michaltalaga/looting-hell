/** The two base bodies a character kit is made for: each piece of it comes in a version for each. */
export type KitFigure = "female" | "male";

/** One piece a slot can hold, such as the peasant's trousers: its file for each figure, and, where it shows skin, a sample of that skin's colour in its texture. */
export interface KitOption {
  readonly id: string;
  readonly label: string;
  readonly models: Readonly<Record<KitFigure, string>>;
  readonly skin?: string;
}

/**
 * A place on the figure a piece goes, such as the legs: each fighter type picks one of its options, or none
 * where the slot may stay empty. A slot's pieces are dyed the fighter type's colour for that slot, or the hair's.
 */
export interface KitSlot {
  readonly id: string;
  readonly label: string;
  /** The words for no piece; a slot without them always holds one. */
  readonly none?: string;
  /** Dyed the hair's colour rather than a colour of its own, as hair and beards are. */
  readonly hair?: boolean;
  readonly options: readonly KitOption[];
}

/**
 * A library of ready-made character pieces, all rigged to one skeleton that the game's clips fit: two base
 * bodies and the pieces that dress them. A fighter is a base body with one piece in each slot, dyed and
 * reshaped by the steps that make it. A bigger library is a new kit, or more options in this one's slots.
 */
export interface CharacterKit {
  readonly id: string;
  readonly label: string;
  /** Where its files are, in the pipeline's sources. */
  readonly folder: string;
  readonly bases: Readonly<Record<KitFigure, string>>;
  readonly slots: readonly KitSlot[];
}
