import { PATIENCE } from "../../dom/patience";

/** How long the camera drifts over the whole field, in seconds, under the title "Battle begins". */
export const BATTLE_SECONDS = 4;
/** How long the camera then flies in to where the band sets up, under the title "Deployment". */
export const DEPLOYMENT_SECONDS = 2.8;
/** A frame moves the opening on by no more than this, in seconds: the first ones after loading can take long, and would eat the first title. */
const LONGEST_STEP = 0.25;

/** Where a battle's opening is: waiting for the board to load, telling that the battle begins, telling of the deployment, or over. */
export type OpeningStage = "waiting" | "battle" | "deployment" | "over";

/** Something of a battle's opening that others may go along with, such as its sounds: what starts now, and for how long. */
export type OpeningMoment =
  | { readonly type: "battleBegins"; readonly seconds: number }
  | { readonly type: "deploymentBegins"; readonly seconds: number }
  /** The player didn't wait for the rest: what still goes along with it should end. */
  | { readonly type: "openingSkipped" };

export type OpeningListener = (moment: OpeningMoment) => void;

/** The course of a battle's opening in time, whatever shows it: it starts once the board is ready, or has been waited for long enough, and can be skipped at any time. */
export class OpeningTimeline {
  private readonly announce: OpeningListener;
  private at: OpeningStage = "waiting";
  private waited = 0;
  private played = 0;
  private hurried = false;

  constructor(announce: OpeningListener = () => {}) {
    this.announce = announce;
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
    if (this.at === "battle" && this.played >= BATTLE_SECONDS) {
      this.at = "deployment";
      this.announce({ type: "deploymentBegins", seconds: DEPLOYMENT_SECONDS });
    }
    if (this.played >= BATTLE_SECONDS + DEPLOYMENT_SECONDS) this.at = "over";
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
    this.at = "battle";
    this.announce({ type: "battleBegins", seconds: BATTLE_SECONDS });
  }
}
