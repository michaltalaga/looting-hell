import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { PieceOf } from "../../ui/piece";
import { paragraph, title } from "../../ui/pieces";
import type { BoardStage } from "../boardStage";
import type { SplashEnvironment } from "../splash/battleSplash";
import { BattleSplash } from "../splash/battleSplash";
import { openingDark } from "./openingDark";
import type { OpeningFlight } from "./openingFlight";
import { cutOver, flightOver } from "./openingFlight";
import type { OpeningListener, OpeningStage } from "./openingTimeline";
import { FIELD_SECONDS, OpeningTimeline, TELLING_SECONDS } from "./openingTimeline";
import "./openingSplash.css";

/** How long the splash takes to fade once it is over, in seconds (`battleSplash.css`); then it is taken off the screen. */
const FADE_SECONDS = 0.6;

/** How a battle opens, and the fights in it: what it is called, what the splash needs, and who goes along with it, such as its sounds. */
export interface OpeningScript extends SplashEnvironment {
  /** What the battle is called, such as its mission; one with no name has no title. */
  readonly place: string;
  /** Why things are there as they are, told under its name for as long as the field is shown; none: only the name is. */
  readonly premise?: string;
  readonly announce?: OpeningListener;
}

/**
 * A battle's opening: hell's dark while the board loads, then the name of the place on a sheet over the whole field, and a
 * camera flight under it, from the field seen from its side to the view the battle starts with. Until it is over it keeps
 * every click and key from the battle, and any of them skips it.
 */
export class BattleOpening {
  private readonly script: OpeningScript;
  private readonly fieldSeconds: number;
  private readonly timeline: OpeningTimeline;
  private readonly splash: BattleSplash;
  private flight: OpeningFlight | null = null;
  private landed = false;
  private fading = 0;

  /** `changed`: has it shown again. */
  constructor(script: OpeningScript, changed: () => void) {
    this.script = script;
    this.fieldSeconds = script.premise ? TELLING_SECONDS : FIELD_SECONDS;
    this.timeline = new OpeningTimeline(script.announce, this.fieldSeconds);
    const { place } = script;
    this.splash = new BattleSplash(script, { testId: "battle-opening", title: place === "" ? null : { name: "place", piece: title({ name: "box splash-sheet" }, place) } }, changed);
  }

  get stage(): OpeningStage {
    return this.timeline.stage;
  }

  /** Whether nothing of it is left, not even its splash fading out. */
  get isGone(): boolean {
    return this.landed && this.fading >= FADE_SECONDS;
  }

  get piece(): PieceOf<"part"> {
    const { stage, script } = this;
    return this.splash.piece({
      stage,
      anything: stage === "over" ? undefined : () => this.timeline.skip(),
      under: openingDark(stage !== "waiting", script),
      over: stage !== "waiting" && script.premise && paragraph({ name: "splash-premise", marks: { testid: "battle-premise" } }, script.premise),
    });
  }

  /** One frame: the camera flies on, before the board is drawn. */
  frame(seconds: number, stage: BoardStage, board: BoardPicture, aspect: number): void {
    if (this.landed) {
      this.fading += seconds;
      return;
    }
    // The board opens on the view the battle starts with: where the flight lands.
    if (!this.flight && stage.sight) this.flight = (this.script.still ? cutOver : flightOver)(board, stage.sight, aspect, this.fieldSeconds);
    this.timeline.frame(seconds, stage.isReady);
    const over = this.stage === "over";
    if (this.flight) stage.lookFrom(this.flight(over ? Number.POSITIVE_INFINITY : this.timeline.seconds));
    // The title stays up as the camera comes down; over, the splash fades out whole.
    if (this.stage === "field") this.splash.slam();
    this.landed = over;
  }

  dispose(): void {
    this.splash.dispose();
  }
}
