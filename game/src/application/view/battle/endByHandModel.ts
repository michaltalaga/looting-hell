/** What is picked of a battle's end: whether the player wins, or what becomes of one of their fighters. */
export type EndByHandIntent =
  | { readonly type: "pickOutcome"; readonly won: boolean }
  | { readonly type: "pickFate"; readonly fighterId: string; readonly fateId: string };

/** One thing to pick, lit where it is picked. */
export interface EndChoice {
  readonly label: string;
  readonly isOn: boolean;
  readonly intent: EndByHandIntent;
}

/** One of the player's fighters: what is picked for them, and what else could be. */
export interface PickedFate {
  readonly fighterId: string;
  readonly name: string;
  readonly fate: string;
  readonly falls: boolean;
  readonly choices: readonly EndChoice[];
}

/** What picking a battle's end shows. */
export interface EndByHandModel {
  readonly heading: string;
  readonly outcomes: readonly EndChoice[];
  readonly fatesLabel: string;
  readonly fates: readonly PickedFate[];
  readonly end: string;
}
