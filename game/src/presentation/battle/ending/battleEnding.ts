import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { Point } from "../../../domain/battle/point";
import type { PieceOf } from "../../ui/piece";
import type { Sight } from "../boardSight";
import type { BoardStage } from "../boardStage";
import type { SplashEnvironment } from "../splash/battleSplash";
import { BattleSplash, splashDark } from "../splash/battleSplash";
import type { Lettering } from "../splash/lettering";
import { lettering } from "../splash/lettering";
import defeat from "../splash/parchments/defeat.webp";
import victory from "../splash/parchments/victory.webp";
import { sweep } from "../splash/sweep";
import { CLOSE_HIGH, closeOn, CLOSING_SECONDS, DRAWING_BACK_SECONDS, wholeField } from "./endingFlight";
import type { EndingListener, EndingStage } from "./endingTimeline";
import { EndingTimeline, LEAVING_SECONDS } from "./endingTimeline";
import "./endingSplash.css";

const VICTORY: Lettering = { parchment: victory, words: "Victory", width: 1200, height: 533, middle: 0.37, letters: 0.185 };
const DEFEAT: Lettering = { parchment: defeat, words: "Defeat", width: 1200, height: 593, middle: 0.37, letters: 0.215 };

const MS_PER_SECOND = 1000;

/** What a battle's ending needs, and who goes along with it, such as its sounds. */
export interface EndingScript extends SplashEnvironment {
  readonly announce?: EndingListener;
}

/** A move of the camera from where it was: how long it takes, and how much of that has passed, in seconds. */
interface CameraMove {
  readonly to: "decided" | "field";
  readonly from: Sight;
  readonly sight: Sight;
  readonly seconds: number;
  passed: number;
}

/** Where a battle was decided, and how many metres of the field to see there from top to bottom; as many as show somebody lying there unless told so. */
export interface DecidedAt {
  readonly at: Point;
  readonly metresHigh?: number;
}

/** How the battle ended: whether the player won, and where that was decided: where the last fighter fell, or they did what they came for; nowhere when a side left the field. */
export interface BattleOutcome {
  readonly won: boolean;
  readonly decidedAt: DecidedAt | null;
}

/**
 * A battle's ending: the camera closes in on the last fighter as it falls, or on whoever did what they came for, and rests on it, then draws back over the whole
 * field while the outcome slams down over it. A click or a key hurries it on once the fighter lies there; once the outcome
 * is told, the field is the player's to look over until they leave, and it goes dark.
 */
export class BattleEnding {
  private readonly script: EndingScript;
  private readonly outcome: BattleOutcome;
  private readonly timeline: EndingTimeline;
  private readonly splash: BattleSplash;
  /** Has it shown again. */
  private readonly changed: () => void;
  private move: CameraMove | null = null;
  private going: ReturnType<typeof setTimeout> | null = null;

  constructor(script: EndingScript, outcome: BattleOutcome, changed: () => void) {
    this.script = script;
    this.outcome = outcome;
    this.timeline = new EndingTimeline({ won: outcome.won, hasPlace: outcome.decidedAt !== null }, script.announce);
    this.changed = changed;
    const { won } = outcome;
    this.splash = new BattleSplash(script, { testId: "battle-ending", name: won ? "won" : "lost", title: { name: won ? "victory" : "defeat", piece: lettering(won ? VICTORY : DEFEAT) } }, changed);
  }

  get stage(): EndingStage {
    return this.timeline.stage;
  }

  /** Nothing of a title while the last fighter falls and lies there, then "Victory", or "Defeat" in a deeper dark, and hell's dark as the player leaves. */
  get piece(): PieceOf<"part"> {
    const { stage } = this;
    const isTold = stage === "told" || stage === "leaving";
    return this.splash.piece({ stage, anything: isTold ? undefined : () => this.timeline.hurry(), over: splashDark(stage !== "leaving") });
  }

  /** One frame: the camera moves on, before the board is drawn. */
  frame(seconds: number, stage: BoardStage, board: BoardPicture, aspect: number): void {
    this.timeline.frame(seconds);
    // Whether the title passed by itself or was hurried on, it is there from here on.
    if (this.stage === "title" || this.stage === "told") this.splash.slam();
    if (!this.script.still) this.moveCamera(seconds, stage, board, aspect);
  }

  /** Goes dark, then calls `gone`. */
  leave(gone: () => void): void {
    this.timeline.leave();
    if (this.stage !== "leaving" || this.going !== null) return;
    this.changed();
    this.going = setTimeout(gone, LEAVING_SECONDS * MS_PER_SECOND);
  }

  dispose(): void {
    if (this.going !== null) clearTimeout(this.going);
    this.splash.dispose();
  }

  /** Closes in on where it was decided, then draws back over the field; where a move has ended, the camera is the player's. */
  private moveCamera(seconds: number, stage: BoardStage, board: BoardPicture, aspect: number): void {
    const from = stage.sight;
    if (!from) return;
    const { decidedAt } = this.outcome;
    const watchesWhere = this.stage === "fall" || this.stage === "lying";
    if (watchesWhere && decidedAt) this.move ??= { to: "decided", from, sight: closeOn(decidedAt.at, from, board, decidedAt.metresHigh ?? CLOSE_HIGH), seconds: CLOSING_SECONDS, passed: 0 };
    else if (this.move?.to !== "field") this.move = { to: "field", from, sight: wholeField(board, from, aspect), seconds: DRAWING_BACK_SECONDS, passed: 0 };
    const { move } = this;
    if (!move || move.passed >= move.seconds) return;
    move.passed += seconds;
    stage.lookFrom(sweep(move.from, move.sight, move.passed / move.seconds));
  }
}
