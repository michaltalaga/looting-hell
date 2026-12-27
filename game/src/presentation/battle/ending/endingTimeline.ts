/** How long the last fighter takes to fall, in seconds: as long as the slowest. */
export const FALL_SECONDS = 2.4;
/** How long the fallen is then looked at before the title, lying still, in seconds. */
export const LYING_SECONDS = 2;
/** How long the title has the screen to itself, in seconds: it slams down, stands and goes up (`battleSplash.css`). */
export const TITLE_SECONDS = 2.1;
/** How long the field takes to go dark once the player leaves, in seconds (`endingSplash.css`). */
export const LEAVING_SECONDS = 0.6;

/** Where a battle's ending is: the last fighter falling, then lying there, the title slamming down, the outcome told until the player leaves, or going dark. */
export type EndingStage = "fall" | "lying" | "title" | "told" | "leaving";

/** Something of a battle's ending that others may go along with, such as its sounds: what starts now, and for how long. */
export type EndingMoment =
  /** The last blow has landed, or what they came for is away. Not announced when a side leaves the field. */
  | { readonly type: "lastFall"; readonly seconds: number }
  /** The title slams down. It stays until the player leaves. */
  | { readonly type: "victory" | "defeat"; readonly seconds: number }
  | { readonly type: "leavingField"; readonly seconds: number };

export type EndingListener = (moment: EndingMoment) => void;

/** How a battle ended: whether the player won, and whether that was decided at one place, by a last fighter's fall or by getting away with what they came for: it is looked at first. */
export interface Outcome {
  readonly won: boolean;
  readonly hasPlace: boolean;
}

/** The stages that pass by themselves: how long each lasts, what follows, and whether the player may hurry it on. The fall they may not: a click made then was still meant for the battle. */
const PASSING: Readonly<Partial<Record<EndingStage, { readonly seconds: number; readonly next: EndingStage; readonly hurried: boolean }>>> = {
  fall: { seconds: FALL_SECONDS, next: "lying", hurried: false },
  lying: { seconds: LYING_SECONDS, next: "title", hurried: true },
  title: { seconds: TITLE_SECONDS, next: "told", hurried: true },
};

/** The course of a battle's ending in time, whatever shows it. The outcome stays told until the player leaves. */
export class EndingTimeline {
  private readonly won: boolean;
  private readonly announce: EndingListener;
  private at: EndingStage = "fall";
  private spent = 0;

  constructor({ won, hasPlace }: Outcome, announce: EndingListener = () => {}) {
    this.won = won;
    this.announce = announce;
    this.enter(hasPlace ? "fall" : "title");
  }

  get stage(): EndingStage {
    return this.at;
  }

  /** Moves on by the time since the last frame. */
  frame(seconds: number): void {
    this.spent += seconds;
    const passing = PASSING[this.at];
    if (passing && this.spent >= passing.seconds) this.enter(passing.next);
  }

  /** Goes on to what comes next at once, while something passes by itself that may be hurried. */
  hurry(): void {
    const passing = PASSING[this.at];
    if (passing?.hurried) this.enter(passing.next);
  }

  /** The player leaves the field, once the outcome is told. */
  leave(): void {
    if (this.at === "told") this.enter("leaving");
  }

  private enter(stage: EndingStage): void {
    this.at = stage;
    this.spent = 0;
    if (stage === "fall") this.announce({ type: "lastFall", seconds: FALL_SECONDS + LYING_SECONDS });
    if (stage === "title") this.announce({ type: this.won ? "victory" : "defeat", seconds: TITLE_SECONDS });
    if (stage === "leaving") this.announce({ type: "leavingField", seconds: LEAVING_SECONDS });
  }
}
