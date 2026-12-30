import { wearingPack } from "../../battle/fighterFigure";
import type { CampFigure, CampLook } from "../../camp/road/campLook";
import { bringing } from "../../camp/road/campLook";
import type { Fought, Haul } from "../afterBattleView";
import { scarred } from "../scarred";
import type { Loads } from "../troupe/loads";

/** The id under which whoever had the mission done is there, whom nobody of the band shares. */
export const CLIENT = "the client";
/** And the one of whoever sits at the desk of Hell's customs. */
export const CUSTOMS = "the customs";

/** What everybody there is drawn as: with a new scar once its fate is known, and with what they brought in their arms and in their pack. One figure each, as what lies against a body is worked out once for each figure. */
export class FiguresSeen {
  private readonly look: CampLook;
  private readonly fought: ReadonlyMap<string, Fought>;
  private readonly haul: Haul;
  private readonly loads: Loads;
  private readonly known: Set<string>;
  private readonly figures = new Map<string, CampFigure | null>();

  constructor(look: CampLook, fought: readonly Fought[], haul: Haul, loads: Loads) {
    this.look = look;
    this.fought = new Map(fought.map((each) => [each.id, each]));
    this.haul = haul;
    this.loads = loads;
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
    const figure = this.drawn(id);
    this.figures.set(id, figure);
    return figure;
  }

  /** The model of what somebody has in their arms, or is to have; null for whoever has them free all the while. */
  private inArms(id: string): string | null {
    const { takes = null } = this.haul.client ?? {};
    if (takes && (id === CLIENT || id === this.loads.brings)) return this.look.sceneryModel(`props/${takes.propId}`);
    const find = this.loads.of.get(id)?.inArms ?? null;
    return find === null ? null : this.look.lootModel(this.haul.finds[find]?.lootId ?? "");
  }

  private drawn(id: string): CampFigure | null {
    const fighter = this.fought.get(id);
    const awaiting = id === CLIENT ? this.haul.client : id === CUSTOMS ? this.haul.customs : null;
    const likeness = fighter ? (this.known.has(id) ? scarred(fighter) : fighter) : awaiting && { villagerId: awaiting.villagerId };
    const figure = likeness && this.look.figureOf(likeness);
    const pack = this.loads.of.get(id)?.inPack.length ? this.look.pack : null;
    const packed = figure && pack ? wearingPack(figure, pack) : figure;
    const model = this.inArms(id);
    return packed && model ? bringing(packed, model) : packed;
  }
}
