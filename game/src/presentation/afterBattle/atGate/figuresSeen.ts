import type { CampFigure, CampLook } from "../../camp/road/campLook";
import type { Fought } from "../afterBattleView";
import { scarred } from "../scarred";

/** What everybody there is drawn as: with a new scar once their fate is known. One figure each, as what lies against a body is worked out once for each figure. */
export class FiguresSeen {
  private readonly look: CampLook;
  private readonly fought: ReadonlyMap<string, Fought>;
  private readonly known: Set<string>;
  private readonly figures = new Map<string, CampFigure | null>();

  constructor(look: CampLook, fought: readonly Fought[]) {
    this.look = look;
    this.fought = new Map(fought.map((each) => [each.id, each]));
    this.known = new Set(fought.filter(({ fate }) => fate !== null).map(({ id }) => id));
  }

  /** What became of somebody has been seen, and so is what marks them for good. */
  know(id: string): void {
    if (this.known.has(id)) return;
    this.known.add(id);
    this.figures.delete(id);
  }

  of(id: string): CampFigure | null {
    const found = this.figures.get(id);
    if (found !== undefined) return found;
    const fighter = this.fought.get(id);
    const figure = fighter ? this.look.figureOf(this.known.has(id) ? scarred(fighter) : fighter) : null;
    this.figures.set(id, figure);
    return figure;
  }
}
