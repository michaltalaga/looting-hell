import type { Board } from "../../../domain/battle/board";
import type { Point } from "../../../domain/battle/point";
import type { Sight } from "../boardSight";
import type { BoardStage } from "../boardStage";
import { takeAnyKey } from "../splash/anyKey";
import type { SplashEnvironment } from "../splash/battleSplash";
import { sweep } from "../splash/sweep";
import { closeOn, CLOSING_SECONDS, DRAWING_BACK_SECONDS, wholeField } from "./endingFlight";
import { EndingSplash } from "./endingSplash";
import type { EndingListener, EndingStage } from "./endingTimeline";
import { EndingTimeline, LEAVING_SECONDS } from "./endingTimeline";

const MS_PER_SECOND = 1000;

/** What a battle's ending needs, and who goes along with it, such as its sounds. */
export interface EndingScript extends SplashEnvironment {
  readonly announce?: EndingListener;
}

/** A move of the camera from where it was: how long it takes, and how much of that has passed, in seconds. */
interface CameraMove {
  readonly to: "fallen" | "field";
  readonly from: Sight;
  readonly sight: Sight;
  readonly seconds: number;
  passed: number;
}

/** How the battle ended: whether the player won, and where the last fighter fell; nowhere when a side left the field. */
export interface BattleOutcome {
  readonly won: boolean;
  readonly fallenAt: Point | null;
}

/**
 * A battle's ending: the camera closes in on the last fighter as it falls and rests on it, then draws back over the whole
 * field while the outcome slams down over it. A click or a key hurries it on once the fighter lies there; once the outcome
 * is told, the field is the player's to look over until they leave, and it goes dark.
 */
export class BattleEnding {
  private readonly script: EndingScript;
  private readonly outcome: BattleOutcome;
  private readonly timeline: EndingTimeline;
  private readonly splash: EndingSplash;
  private readonly letKeysGo: () => void;
  private move: CameraMove | null = null;
  private going: ReturnType<typeof setTimeout> | null = null;

  constructor(screen: HTMLElement, script: EndingScript, outcome: BattleOutcome) {
    this.script = script;
    this.outcome = outcome;
    this.timeline = new EndingTimeline({ won: outcome.won, byFall: outcome.fallenAt !== null }, script.announce);
    this.splash = new EndingSplash(outcome.won, script, () => this.timeline.hurry());
    this.letKeysGo = takeAnyKey(screen.ownerDocument, () => this.timeline.hurry());
    this.splash.show(this.stage);
    screen.append(this.splash.element);
  }

  get stage(): EndingStage {
    return this.timeline.stage;
  }

  /** One frame: the camera moves on, before the board is drawn. */
  frame(seconds: number, stage: BoardStage, board: Board, aspect: number): void {
    this.timeline.frame(seconds);
    this.splash.show(this.stage);
    if (this.stage === "told") this.letKeysGo();
    if (!this.script.still) this.moveCamera(seconds, stage, board, aspect);
  }

  /** Goes dark, then calls `gone`. */
  leave(gone: () => void): void {
    this.timeline.leave();
    if (this.stage !== "leaving" || this.going !== null) return;
    this.splash.show(this.stage);
    this.going = setTimeout(gone, LEAVING_SECONDS * MS_PER_SECOND);
  }

  dispose(): void {
    if (this.going !== null) clearTimeout(this.going);
    this.letKeysGo();
    this.splash.dispose();
  }

  /** Closes in on the fallen, then draws back over the field; where a move has ended, the camera is the player's. */
  private moveCamera(seconds: number, stage: BoardStage, board: Board, aspect: number): void {
    const from = stage.sight;
    if (!from) return;
    const { fallenAt } = this.outcome;
    const watchesFallen = this.stage === "fall" || this.stage === "lying";
    if (watchesFallen && fallenAt) this.move ??= { to: "fallen", from, sight: closeOn(fallenAt, from, board), seconds: CLOSING_SECONDS, passed: 0 };
    else if (this.move?.to !== "field") this.move = { to: "field", from, sight: wholeField(board, from, aspect), seconds: DRAWING_BACK_SECONDS, passed: 0 };
    const { move } = this;
    if (!move || move.passed >= move.seconds) return;
    move.passed += seconds;
    stage.lookFrom(sweep(move.from, move.sight, move.passed / move.seconds));
  }
}
