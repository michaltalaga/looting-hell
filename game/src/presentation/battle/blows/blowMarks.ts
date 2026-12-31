import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { BattleMoment } from "../../../application/view/battle/battleToShow";
import type { Box, Spot } from "../../space/spot";
import type { BoardStage } from "../boardStage";
import type { Spillage } from "../fighterFigure";
import type { BlowDrawings, DrawnBlow } from "./blowDrawings";
import { broughtInto } from "./blowPlace";

/** What has just wounded somebody, or missed them, not shown yet: whoever fell by it is told of right after it. */
interface Landed {
  readonly attackerId: string;
  readonly defenderId: string;
  wounds: number;
  isHard: boolean;
}

/** A blow being shown, beside this fighter. */
interface Mark {
  readonly drawn: DrawnBlow;
  hurt: FighterShown;
  seconds: number;
}

/** The board as it is drawn now, in a picture of this size. */
export interface BoardSeen {
  readonly stage: Pick<BoardStage, "screenSpots">;
  readonly width: number;
  readonly height: number;
  /** Those the player sees. */
  readonly fighters: readonly FighterShown[];
  /** The part of the picture that no panel lies over. */
  readonly clear: () => Box;
  readonly spillsOf: (fighter: FighterShown) => Spillage;
}

/**
 * Shows what each blow came to beside whoever it was struck at, as it lands: the wounds in a splash of blood, or that it
 * missed; and so what comes of a blow later, such as bleeding. Each goes by itself after a moment.
 */
export class BlowMarks {
  private readonly drawings: BlowDrawings;
  private landed: Landed[] = [];
  private marks: Mark[] = [];
  private shown = 0;

  constructor(drawings: BlowDrawings) {
    this.drawings = drawings;
  }

  /** Draws in squares this wide from now on, in the screen's pixels, or smoothly for none. */
  drawIn(squares: number | undefined): void {
    this.drawings.drawIn(squares);
    this.clear();
  }

  hear(event: BattleMoment): void {
    if (event.type === "wentBack") this.clear();
    if (event.type === "blowLanded") this.landed.push({ ...event, isHard: event.isCritical });
    if (event.type === "hurt") this.hurt(event);
    if (event.type === "fighterDown") { for (const blow of this.landed) if (blow.defenderId === event.fighterId) blow.isHard = true; }
  }

  /** Moves every mark on by these seconds, with whoever it is beside, and begins those of the blows that have just landed. */
  frame(seconds: number, board: BoardSeen): void {
    for (const mark of this.marks) mark.seconds += seconds;
    for (const blow of this.landed.splice(0)) this.show(blow, board);
    this.keepOnly(({ drawn, seconds: gone }) => gone < drawn.lasts);
    if (this.marks.length === 0) return;
    const clear = board.clear();
    for (const mark of this.marks) {
      mark.hurt = board.fighters.find(({ id }) => id === mark.hurt.id) ?? mark.hurt;
      const chest = spotOf(mark.hurt, board, "chest");
      const moved = broughtInto(clear, chest, mark.drawn.reads);
      mark.drawn.draw(mark.seconds, { x: chest.x + moved.x, y: chest.y + moved.y });
    }
  }

  /** Whoever a blow has just knocked into something is hurt by both at once: one number tells of it. */
  private hurt({ fighterId, byId, wounds }: Extract<BattleMoment, { type: "hurt" }>): void {
    const blow = this.landed.find(({ defenderId }) => defenderId === fighterId);
    if (blow) blow.wounds += wounds;
    else this.landed.push({ attackerId: byId, defenderId: fighterId, wounds, isHard: false });
  }

  private show({ attackerId, defenderId, wounds, isHard }: Landed, board: BoardSeen): void {
    const hurt = board.fighters.find(({ id }) => id === defenderId);
    if (!hurt) return;
    const striker = board.fighters.find(({ id }) => id === attackerId);
    const chest = spotOf(hurt, board, "chest");
    // Away from the striker, where nobody stands in its way; one out of sight must not be given away by it.
    const way = striker && spotOf(striker, board, "chest").x > chest.x ? -1 : 1;
    this.keepOnly((mark) => mark.hurt.id !== hurt.id);
    const drawn = this.drawings.begin({ wounds, isHard, spills: board.spillsOf(hurt), way, index: this.shown }, { id: hurt.id, headToChest: chest.y - spotOf(hurt, board, "head").y });
    this.shown += 1;
    this.marks.push({ drawn, hurt, seconds: 0 });
  }

  private clear(): void {
    this.landed = [];
    this.keepOnly(() => false);
  }

  private keepOnly(isKept: (mark: Mark) => boolean): void {
    for (const mark of this.marks) if (!isKept(mark)) mark.drawn.take();
    this.marks = this.marks.filter(isKept);
  }
}

function spotOf(fighter: FighterShown, { stage, width, height }: BoardSeen, part: "head" | "chest"): Spot {
  const [spot] = stage.screenSpots([fighter], width, height, part);
  if (!spot) throw new Error(`${fighter.id} is nowhere in the picture`);
  return spot;
}
