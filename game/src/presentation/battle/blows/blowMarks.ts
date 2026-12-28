import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import { el } from "../../dom/elements";
import { fontReady, pageFont } from "../../dom/fonts/pageFont";
import type { BoardStage } from "../boardStage";
import type { Spillage } from "../fighterFigure";
import type { CanvasBox } from "../pickBox";
import { bloodSplash } from "./bloodSplash";
import { BlowCanvas } from "./blowCanvas";
import type { BlowPicture } from "./blowPicture";
import { DRAWN_FOR } from "./blowPicture";
import { broughtInto } from "./blowPlace";
import { WORDS_WEIGHT } from "./edgedWords";
import { missWord } from "./missWord";
import "./blowMarks.css";

/** How much smaller and larger a mark may be than it is drawn for: far off it must still be read, and from near it mustn't fill the picture. */
const SCALES = { least: 0.7, most: 1.2 } as const;
/** Letters of fewer of pixel art's squares than this can't be read. */
const FEWEST_SQUARES = 15;
/** What the game prints in. */
const FONT = "--print";

/** A blow that has landed, not shown yet: whoever fell by it is told of right after it. */
interface Landed {
  readonly attackerId: BattleFighterId;
  readonly defenderId: BattleFighterId;
  readonly wounds: number;
  isHard: boolean;
}

/** A blow being shown, beside this fighter. */
interface Mark {
  readonly canvas: BlowCanvas;
  readonly picture: BlowPicture;
  /** What of it has to be in sight, in the page's pixels round where it landed. */
  readonly reads: CanvasBox;
  hurt: BattleFighter;
  seconds: number;
}

/** The board as it is drawn now, on a canvas of this size. */
export interface BoardSeen {
  readonly stage: Pick<BoardStage, "screenSpots">;
  readonly width: number;
  readonly height: number;
  /** Those the player sees. */
  readonly fighters: readonly BattleFighter[];
  /** The part of the picture that no panel lies over. */
  readonly clear: () => CanvasBox;
  readonly spillsOf: (fighter: BattleFighter) => Spillage;
}

/**
 * Shows what each blow came to beside whoever it was struck at, as it lands: the wounds in a splash of blood, or that it
 * missed. Each goes by itself after a moment.
 */
export class BlowMarks {
  readonly element = el("div", { className: "blow-marks" });
  private landed: Landed[] = [];
  private marks: Mark[] = [];
  private squares: number | undefined;
  private shown = 0;

  constructor() {
    void fontReady(pageFont(FONT), WORDS_WEIGHT);
  }

  /** Draws in squares this wide from now on, in page pixels, or smoothly for none. */
  drawIn(squares: number | undefined): void {
    this.squares = squares;
    this.clear();
  }

  hear(event: TacticalSessionEvent): void {
    if (event.type === "wentBack") this.clear();
    if (event.type === "strikeRolled") this.landed.push({ ...event, isHard: event.criticals > 0 });
    if (event.type === "fighterDown") { for (const blow of this.landed) if (blow.defenderId === event.fighterId) blow.isHard = true; }
  }

  /** Moves every mark on by these seconds, with whoever it is beside, and begins those of the blows that have just landed. */
  frame(seconds: number, board: BoardSeen): void {
    for (const mark of this.marks) mark.seconds += seconds;
    for (const blow of this.landed.splice(0)) this.show(blow, board);
    this.keepOnly(({ picture, seconds: gone }) => gone < picture.lasts);
    if (this.marks.length === 0) return;
    const clear = board.clear();
    for (const mark of this.marks) {
      mark.hurt = board.fighters.find(({ id }) => id === mark.hurt.id) ?? mark.hurt;
      const chest = spotOf(mark.hurt, board, "chest");
      const moved = broughtInto(clear, chest, mark.reads);
      mark.canvas.draw(mark.seconds, chest.x + moved.x, chest.y + moved.y);
    }
  }

  private show({ attackerId, defenderId, wounds, isHard }: Landed, board: BoardSeen): void {
    const hurt = board.fighters.find(({ id }) => id === defenderId);
    if (!hurt) return;
    const striker = board.fighters.find(({ id }) => id === attackerId);
    const chest = spotOf(hurt, board, "chest");
    // Away from the striker, where nobody stands in its way; one out of sight must not be given away by it.
    const way = striker && spotOf(striker, board, "chest").x > chest.x ? -1 : 1;
    const picture = wounds > 0 ? bloodSplash : missWord;
    const blow = { wounds, isHard, spills: board.spillsOf(hurt), way, index: this.shown } as const;
    this.shown += 1;
    const asLargeAsThey = Math.min(SCALES.most, Math.max(SCALES.least, (chest.y - spotOf(hurt, board, "head").y) / DRAWN_FOR));
    const scale = Math.max(asLargeAsThey, (FEWEST_SQUARES * (this.squares ?? 0)) / picture.letters(blow));
    this.keepOnly((mark) => mark.hurt.id !== hurt.id);
    const canvas = new BlowCanvas(picture, blow, { scale, squares: this.squares, font: pageFont(FONT) });
    canvas.element.dataset["fighter"] = hurt.id;
    const { left, top, right, bottom } = picture.reads(blow);
    this.marks.push({ canvas, picture, hurt, seconds: 0, reads: { left: left * scale, top: top * scale, right: right * scale, bottom: bottom * scale } });
    this.element.append(canvas.element);
  }

  private clear(): void {
    this.landed = [];
    this.keepOnly(() => false);
  }

  private keepOnly(isKept: (mark: Mark) => boolean): void {
    for (const mark of this.marks) if (!isKept(mark)) mark.canvas.element.remove();
    this.marks = this.marks.filter(isKept);
  }
}

function spotOf(fighter: BattleFighter, { stage, width, height }: BoardSeen, part: "head" | "chest"): { readonly x: number; readonly y: number } {
  const [spot] = stage.screenSpots([fighter], width, height, part);
  if (!spot) throw new Error(`${fighter.id} is nowhere in the picture`);
  return spot;
}
