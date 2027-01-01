import { PATIENCE } from "../../patience";

/** How long the camera drifts over the whole field, in seconds, under the name of the place. */
export const FIELD_SECONDS = 4;
/** The same where the reason for the fight is told as well, which takes longer to read. */
export const TELLING_SECONDS = 11;
/** How long the camera then flies in to where the band comes in. */
export const LANDING_SECONDS = 2.8;
/** A frame moves the opening on by no more than this, in seconds: the first ones after loading can take long, and would eat the first title. */
const LONGEST_STEP = 0.25;

/** Where a battle's opening is: waiting for the board to load, showing the whole field, coming down to the band, or over. */
export type OpeningStage = "waiting" | "field" | "landing" | "over";

/** Something of a battle's opening, or of a fight's in it, that others may go along with, such as its sounds: what starts now, and for how long. */
export type OpeningMoment =
  | { readonly type: "battleOpens"; readonly seconds: number }
  | { readonly type: "bandComesIn"; readonly seconds: number }
  /** The player didn't wait for the rest: what still goes along with it should end. */
  | { readonly type: "openingSkipped" }
  /** The two sides have met, and it is told (`FightSign`). */
  | { readonly type: "fightBegins" };

export type OpeningListener = (moment: OpeningMoment) => void;

/** The course of a battle's opening in time, whatever shows it: it starts once the board is ready, or has been waited for long enough, and can be skipped at any time. */
export class OpeningTimeline {
  private readonly announce: OpeningListener;
  private readonly fieldSeconds: number;
  private at: OpeningStage = "waiting";
  private waited = 0;
  private played = 0;
  private hurried = false;

  /** `fieldSeconds`: how long the whole field is shown for. */
  constructor(announce: OpeningListener = () => {}, fieldSeconds = FIELD_SECONDS) {
    this.announce = announce;
    this.fieldSeconds = fieldSeconds;
  }

  get stage(): OpeningStage {
    return this.at;
  }

  /** Seconds since the board was first shown. */
  get seconds(): number {
    return this.played;
  }

  /** Moves on by the time since the last frame. */
  frame(seconds: number, boardReady: boolean): void {
    if (this.at === "over") return;
    if (this.at === "waiting") {
      this.waited += seconds;
      if (boardReady || this.waited >= PATIENCE) this.begin();
      return;
    }
    this.played += Math.min(seconds, LONGEST_STEP);
    if (this.at === "field" && this.played >= this.fieldSeconds) {
      this.at = "landing";
      this.announce({ type: "bandComesIn", seconds: LANDING_SECONDS });
    }
    if (this.played >= this.fieldSeconds + LANDING_SECONDS) this.at = "over";
  }

  /** Goes straight to the battle; while the board still loads, as soon as it is there. */
  skip(): void {
    if (this.at === "waiting") this.hurried = true;
    else if (this.at !== "over") {
      this.at = "over";
      this.announce({ type: "openingSkipped" });
    }
  }

  private begin(): void {
    if (this.hurried) {
      this.at = "over";
      this.announce({ type: "openingSkipped" });
      return;
    }
    this.at = "field";
    this.announce({ type: "battleOpens", seconds: this.fieldSeconds });
  }
}
