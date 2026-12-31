import type { Standing } from "../../road/ground";
import type { RoadPlan } from "../../road/roadPlan";
import type { Goings } from "../goings";
import { wayToBed } from "../routes";
import { isSamePlace } from "../samePlace";
import { ON_THE_GROUND } from "../settingDown/onTheGround";
import type { Comers, Homecomer } from "./comers";
import { isHome } from "./comers";
import type { PlaceKind, RestingPlace } from "./restingPlace";
import type { StretcherWays } from "./stretcherWays";
import type { Brought } from "./trips";
import { BEARERS } from "./trips";

/** Somebody brought to where their bed would be. */
export interface ToBed extends Brought {
  readonly bed: Standing;
}
export const isToBed = (brought: Brought): brought is ToBed => "bed" in brought;

/** Whoever looks after the wounded, by their id; null where there is nobody. */
export interface SickbedHelpers {
  readonly carer: string | null;
}

/** What bringing somebody to a bed needs of the camp. */
interface Needs {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  readonly comers: Pick<Comers, "isBusy">;
  readonly ways: Pick<StretcherWays, "sweptTo">;
  readonly helpers: () => SickbedHelpers;
}

/** The beds that the wounded are brought to: the stretcher stays there as their bed. Whoever looks after them is out of the way until the last of those stands by the others. */
export class Sickbeds implements PlaceKind {
  readonly rooms = [];
  readonly isGoingOn = false;
  private readonly needs: Needs;
  /** Those bound for a bed, or lying in the one they were brought to. */
  private wounded: readonly Homecomer[] = [];
  /** Where whoever looks after them stands meanwhile; null while nobody is carried to a bed. */
  private waits: Standing | null = null;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  placeOf(brought: Brought): RestingPlace | null {
    if (!isToBed(brought)) return null;
    const { bed, id } = brought;
    const { plan, goings } = this.needs;
    const isTheirTurn = () => this.isTurnOf(id);
    return {
      kind: this,
      isForTheDead: false,
      setDown: ON_THE_GROUND,
      wayThere: (around, before, from) => wayToBed(plan, bed, around, before > 0 ? before - 1 : null, from),
      get isReady() {
        return isTheirTurn();
      },
      hasCome: () => {},
      isSetDown: () => goings.giveBack(id, true),
      attend: () => true,
      isTheirs: true,
      isDone: true,
      showsStretcher: true,
      // A sleeper who gets up leaves it.
      get keepsStretcher() {
        return goings.bedsOut.some((out) => isSamePlace(out, bed));
      },
    };
  }

  /** They may be in the way of these where they stand. */
  moreAreBrought(): void {
    this.waits = null;
  }

  fewerAreBrought(): void {
    this.waits = null;
    const { carer } = this.needs.helpers();
    if (carer !== null && !this.needs.comers.isBusy(carer)) this.needs.goings.send(carer, null);
  }

  see(comers: readonly Homecomer[]): void {
    this.wounded = comers.filter(({ brought }) => isToBed(brought));
  }

  /** Has whoever looks after the wounded go aside, or back. They are sent once, as each call has them set off again. */
  pass(): void {
    const { goings, comers, ways, helpers } = this.needs;
    const { carer } = helpers();
    if (carer === null) return;
    const onTheirWay = this.wounded.filter(({ doing }) => doing !== "over");
    // Whoever carries goes back to the wounded afterwards.
    const isNeededOut = onTheirWay.length > 0 && !comers.isBusy(carer);
    if (isNeededOut === (this.waits !== null)) return;
    this.waits = isNeededOut ? goings.asideFrom(carer, onTheirWay.flatMap((comer) => ways.sweptTo(comer))) : null;
    if (!comers.isBusy(carer)) goings.send(carer, this.waits && { ...this.waits, doing: "stand" });
  }

  end(): void {
    const { carer } = this.needs.helpers();
    if (carer !== null) this.needs.goings.putInPlace(carer);
    this.wounded = [];
    this.waits = null;
  }

  /** Whether a stretcher stands there in place of a bed, or is on its way there. */
  isBed(bed: Standing): boolean {
    return this.wounded.some(({ brought }) => isToBed(brought) && isSamePlace(brought.bed, bed));
  }

  /**
   * Whether everybody brought to a bed before them lies in theirs, and those who carried them have left it: there is no room
   * beside the beds for more than one stretcher and its bearers. Let in any sooner, the next would have those wait who are
   * about to leave, until it comes to stand right before them.
   */
  private isTurnOf(id: string): boolean {
    const before = this.wounded.slice(0, this.wounded.findIndex(({ brought }) => brought.id === id));
    return before.every((other) => isHome(other) && !BEARERS.some((bearer) => this.needs.goings.isYetToSetOff(other.bearers[bearer])));
  }
}
