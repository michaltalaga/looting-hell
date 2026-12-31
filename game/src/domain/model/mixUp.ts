/** The drollery that has it come about, by id. */
export const WRONG_PATIENT = "wrong-patient";

/** What is shown and told while one of the enemy lies in a fighter's bed, and the fighter in one in hell, the bearers having taken one for the other. Content, as data. */
export interface MixUp {
  /** The kinds of foes that bearers may take for one of the band, by id. */
  readonly foes: readonly string[];
  /** What whoever lies in the bed looks like, whichever of them it is: a figure by its id, and how many times as large as it is made, as they are too long for the bed. */
  readonly patient: { readonly figure: string; readonly size: number };
  /** What ails whoever lies in the bed: told after the battle, and beside the wounds on the fighter's card. */
  readonly ailment: string;
  /** What villagers say meanwhile, by their ids, before all else they have to say. `PATIENT` stands for the fighter's name. */
  readonly sayings: Readonly<Record<string, readonly string[]>>;
}
