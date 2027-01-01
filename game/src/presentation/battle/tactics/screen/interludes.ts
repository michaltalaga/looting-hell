import type { BattleMoment } from "../../../../application/view/battle/battleToShow";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { Point } from "../../../../domain/battle/point";
import type { Child } from "../../../ui/piece";
import type { BoardStage } from "../../boardStage";
import type { DecidedAt, EndingScript } from "../../ending/battleEnding";
import { BattleEnding } from "../../ending/battleEnding";
import type { OpeningScript } from "../../opening/battleOpening";
import { BattleOpening } from "../../opening/battleOpening";
import { FightSign } from "../../opening/fightSign";
import { PermitSign } from "../../permit/permitSign";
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

/** How much of the field is seen, in metres from top to bottom, as something large gives way: a gate is a house high. */
const GIVING_WAY_HIGH = 15;

/**
 * What plays over a battle between its moments: its opening, the signs that a fight begins and is over, and its ending.
 * `stages` says how far the first and the last are, by which the screen hides its panels meanwhile.
 */
export class Interludes {
  private readonly walkingSign: WalkingSign;
  private readonly permitSign: PermitSign;
  /** Has all of it shown again. */
  private readonly changed: () => void;
  private opening: BattleOpening | null = null;
  private fightSign: FightSign | null = null;
  private endingScript: EndingScript | null = null;
  private ending: BattleEnding | null = null;
  /** The last fighter to fall, for the ending to show; nobody once a side has left the field, or the band walks about on it again. */
  private lastFallen: Fallen | null = null;
  /** Where somebody has done what they came for, which decides the battle: got away with it, or broken it down; null while nobody has. */
  private doneAt: DecidedAt | null = null;
  private at: { readonly opening?: string; readonly ending?: string } = {};

  constructor(changed: () => void) {
    this.changed = changed;
    this.walkingSign = new WalkingSign(changed);
    this.permitSign = new PermitSign(changed);
  }

  /** What of it lies over everything else on the screen. */
  get pieces(): readonly Child[] {
    return [this.permitSign.piece, this.fightSign?.piece, this.opening?.piece, this.ending?.piece];
  }

  /** The note that a fight is over, which stands among the panels. */
  get note(): Child {
    return this.walkingSign.piece;
  }

  /** How far the opening is, or has come, and the ending; nothing of one that there isn't. */
  get stages(): { readonly opening?: string; readonly ending?: string } {
    return this.at;
  }

  /** Opens the battle with a splash and a flight over the board, and each fight in it with a sign; without this, they start at once. */
  openWith(script: OpeningScript): void {
    this.fightSign = new FightSign(this.changed, script.announce);
    this.opening = new BattleOpening(script, this.changed);
    this.say({ opening: this.opening.stage });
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
    // Whoever asks for a permit comes up as if to fight, and it looks just like it until they have it in hand.
    if (event.type === "fightBegan" || event.type === "permitAsked") this.fightSign?.show();
    if (event.type === "fightEnded") this.walkingSign.tell(event.isFieldClear);
    if (event.type === "fightBegan" || event.type === "battleWon" || event.type === "wentBack") this.walkingSign.takeDown();
    if (event.type === "battleWon" || event.type === "wentBack" || event.type === "permitHanded") this.fightSign?.takeDown();
    this.hearOfPermit(event);
    if (event.type === "fighterDown") this.lastFallen = { id: event.fighterId, at: event.at };
    if (event.type === "gotAway") this.doneAt = { at: event.at };
    if (event.type === "gaveWay") this.doneAt = { at: event.at, metresHigh: GIVING_WAY_HIGH };
    if (event.type === "retreated" || event.type === "fightEnded" || event.type === "wentBack") this.lastFallen = null;
    if (event.type !== "wentBack") return;
    this.doneAt = null;
    this.takeBackEnding();
  }

  private hearOfPermit({ type }: BattleMoment): void {
    if (type === "permitHanded") this.permitSign.hand();
    if (type === "permitAccepted") this.permitSign.accept();
    if (type === "fightBegan" || type === "battleWon" || type === "retreated" || type === "wentBack") this.permitSign.takeDown();
  }

  /** The battle is over: its ending starts, once, and shows whoever decided it, by falling last or by doing what they came for. */
  end(won: boolean): void {
    if (this.ending || !this.endingScript) return;
    this.ending = new BattleEnding(this.endingScript, { won, decidedAt: this.doneAt ?? this.lastFallen }, this.changed);
    this.say({ ending: this.ending.stage });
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
    this.permitSign.dispose();
    this.ending?.dispose();
  }

  private playOpening(seconds: number, { stage, board, aspect }: Picture): void {
    if (!this.opening) return;
    this.opening.frame(seconds, stage, board, aspect);
    this.say({ opening: this.opening.stage });
    if (!this.opening.isGone) return;
    this.opening.dispose();
    this.opening = null;
    this.changed();
  }

  private playEnding(seconds: number, { stage, board, aspect }: Picture): void {
    if (!this.ending) return;
    this.ending.frame(seconds, stage, board, aspect);
    this.say({ ending: this.ending.stage });
  }

  /** The battle isn't over after all: the player went back in it. */
  private takeBackEnding(): void {
    this.ending?.dispose();
    this.ending = null;
    const { ending, ...at } = this.at;
    this.at = at;
    if (ending !== undefined) this.changed();
  }

  private say(at: { readonly opening?: string; readonly ending?: string }): void {
    const now = { ...this.at, ...at };
    if (now.opening === this.at.opening && now.ending === this.at.ending) return;
    this.at = now;
    this.changed();
  }
}
