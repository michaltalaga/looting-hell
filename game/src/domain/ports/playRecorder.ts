/** What is told of something: each a plain value, by a name of its own. */
export type PlayFacts = Readonly<Record<string, string | number | boolean | null | readonly string[]>>;

/** Something the player did, or that came of it, such as a mission begun. */
export interface PlayStep {
  readonly name: string;
  readonly facts?: PlayFacts;
}

/** Is told how the game is played, to see where it falls short. Nothing waits for it, and it never says who plays. */
export interface PlayRecorder {
  /** What holds of all that comes after it, for as long as the tab is open and until it is told otherwise, such as which game is played. */
  about(facts: PlayFacts): void;
  note(step: PlayStep): void;
}

/** Records how the game is played while it is on: the steps it is told, and whatever it sees by itself. It has sent nothing before it is first started, but may be told what holds of all that is to come. */
export interface PlayRecording extends PlayRecorder {
  start(): void;
  stop(): void;
}
