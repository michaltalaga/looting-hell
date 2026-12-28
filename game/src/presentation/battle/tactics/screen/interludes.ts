import type { BattleMoment } from "../../../../application/view/battle/battleToShow";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { Point } from "../../../../domain/battle/point";
import type { BoardStage } from "../../boardStage";
import type { EndingScript } from "../../ending/battleEnding";
import { BattleEnding } from "../../ending/battleEnding";
import type { OpeningScript } from "../../opening/battleOpening";
import { BattleOpening } from "../../opening/battleOpening";
import { FightSign } from "../../opening/fightSign";
import { WalkingSign } from "../walkingSign";

/** What a frame of the battle is drawn on: the board, and how much wider than high the picture is. */
interface Picture {
  readonly stage: BoardStage;
  readonly board: BoardPicture;
  readonly aspect: number;
}

/** Somebody who fell, and where. */
interface Fallen {
  readonly id: string;
  readonly at: Point;
}

/**
 * What plays over a battle between its moments: its opening, the signs that a fight begins and is over, and its ending.
 * `data-opening` and `data-ending` say on the screen how far the first and the last are, which hides its panels meanwhile.
 */
export class Interludes {
  readonly walkingSign = new WalkingSign();
  private readonly screen: HTMLElement;
  private opening: BattleOpening | null = null;
  private fightSign: FightSign | null = null;
  private endingScript: EndingScript | null = null;
  private ending: BattleEnding | null = null;
  /** The last fighter to fall, for the ending to show; nobody once a side has left the field, or the band walks about on it again. */
  private lastFallen: Fallen | null = null;
  /** Where somebody has got away with what they came for, which decides the battle; null while nobody has. */
  private gotAwayAt: Point | null = null;

  constructor(screen: HTMLElement) {
    this.screen = screen;
  }

  /** Opens the battle with a splash and a flight over the board, and each fight in it with a sign; without this, they start at once. */
  openWith(script: OpeningScript): void {
    this.fightSign = new FightSign(script.announce);
    this.screen.append(this.fightSign.element);
    this.opening = new BattleOpening(this.screen, script);
    this.screen.setAttribute("data-opening", this.opening.stage);
  }

  /** Ends the battle with a splash over its last fall; without this, its banner shows at once. */
  endWith(script: EndingScript): void {
    this.endingScript = script;
  }

  /** Whether the battle's opening still plays, which nothing of the battle goes on under. */
  get isOpening(): boolean {
    return this.opening !== null && this.opening.stage !== "over";
  }

  /** Whether the battle's ending plays, or has played. */
  get isEnding(): boolean {
    return this.ending !== null;
  }

  /** Whom the ending shows as the last to fall; nobody before it. */
  get fallenLast(): readonly Fallen[] {
    return this.ending && this.lastFallen ? [this.lastFallen] : [];
  }

  /** Whether the opening or the ending has the screen, so that nothing on the board is pointed at or picked. */
  get hasScreen(): boolean {
    return this.opening !== null || this.ending !== null;
  }

  hear(event: BattleMoment): void {
    if (event.type === "fightBegan") this.fightSign?.show();
    if (event.type === "fightEnded") this.walkingSign.tell(event.isFieldClear);
    if (event.type === "fightBegan" || event.type === "battleWon" || event.type === "wentBack") this.walkingSign.takeDown();
    if (event.type === "battleWon" || event.type === "wentBack") this.fightSign?.takeDown();
    if (event.type === "fighterDown") this.lastFallen = { id: event.fighterId, at: event.at };
    if (event.type === "gotAway") this.gotAwayAt = event.at;
    if (event.type === "retreated" || event.type === "fightEnded" || event.type === "wentBack") this.lastFallen = null;
    if (event.type !== "wentBack") return;
    this.gotAwayAt = null;
    this.takeBackEnding();
  }

  /** The battle is over: its ending starts, once, and shows whoever decided it, by falling last or by getting away with the prize. */
  end(won: boolean): void {
    if (this.ending || !this.endingScript) return;
    this.ending = new BattleEnding(this.screen, this.endingScript, { won, decidedAt: this.gotAwayAt ?? this.lastFallen?.at ?? null });
    this.screen.setAttribute("data-ending", this.ending.stage);
  }

  /** The part of a frame that the opening and the ending have, while there is one. */
  frame(seconds: number, picture: Picture): void {
    this.playOpening(seconds, picture);
    this.playEnding(seconds, picture);
  }

  /** The player leaves the field, which goes dark first. */
  leave(gone: () => void): void {
    if (this.ending) this.ending.leave(gone);
    else gone();
  }

  dispose(): void {
    this.opening?.dispose();
    this.fightSign?.dispose();
    this.walkingSign.dispose();
    this.ending?.dispose();
  }

  private playOpening(seconds: number, { stage, board, aspect }: Picture): void {
    if (!this.opening) return;
    this.opening.frame(seconds, stage, board, aspect);
    this.say("data-opening", this.opening.stage);
    if (!this.opening.isGone) return;
    this.opening.dispose();
    this.opening = null;
  }

  private playEnding(seconds: number, { stage, board, aspect }: Picture): void {
    if (!this.ending) return;
    this.ending.frame(seconds, stage, board, aspect);
    this.say("data-ending", this.ending.stage);
  }

  /** The battle isn't over after all: the player went back in it. */
  private takeBackEnding(): void {
    this.ending?.dispose();
    this.ending = null;
    this.screen.removeAttribute("data-ending");
  }

  private say(attribute: string, stage: string): void {
    if (this.screen.getAttribute(attribute) !== stage) this.screen.setAttribute(attribute, stage);
  }
}
