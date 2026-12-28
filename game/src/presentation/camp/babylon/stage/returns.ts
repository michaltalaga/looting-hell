import type { CampSceneModel } from "../../campScene";
import { backSince, fallenBefore, fallenSince, isStillBrought, seenNow } from "../../onFoot/fallen";
import type { Goings } from "../../onFoot/goings";
import type { Brought, Hands } from "../../onFoot/home/trips";
import { handsFor } from "../../onFoot/home/trips";
import type { Homecoming } from "../../onFoot/homecoming";
import { wayHome } from "../../onFoot/routes";
import { leastMissed } from "../../road/arrangeBand";
import type { BandArrangement, Placement } from "../../road/arrangeBand";
import type { CampLook } from "../../road/campLook";
import type { RoadPlan } from "../../road/roadPlan";
import type { SeenBand } from "../../road/seenBand";
import type { Whereabouts } from "../../road/whereabouts";
import type { CampFigures } from "./campFigures";

/** Who comes home from a battle, by their ids, whoever of them `fell`, and who can carry them. */
interface ComingHome extends Omit<Hands, "areReady"> {
  readonly team: readonly string[];
  readonly fell: readonly Brought[];
}
const NOBODY: ComingHome = { team: [], fell: [], inHell: [], inCamp: [] };

/** The band as it is now and where everybody belongs. */
interface Settled {
  readonly model: CampSceneModel;
  readonly band: BandArrangement;
  /** Whether the player looks on in the camp itself, where nobody comes from a battle. */
  readonly isInCamp: boolean;
}

/** What it takes to tell who comes home, and to have them do so. */
interface Needs {
  readonly plan: RoadPlan;
  readonly look: Pick<CampLook, "villager" | "lendAHand">;
  readonly figures: CampFigures;
  readonly goings: Goings;
  readonly homecoming: Homecoming;
  readonly whereabouts: Whereabouts;
  readonly still: () => boolean;
}

/** Who has come home from a battle since the player saw the camp last, on their own feet or carried, and by whom: some of the band, villagers, or others from elsewhere where those are too few. */
export class Returns {
  private readonly needs: Needs;
  /** Those from elsewhere who have come to lend a hand, by their ids. */
  private others: readonly string[] = [];
  /** How the band is now, to be remembered once the player sees it; null while there is nothing new to remember. */
  private bandNow: SeenBand | null = null;

  constructor(needs: Needs) {
    this.needs = needs;
  }

  /** Calls those from elsewhere whose hands are needed, besides those who `were` here already and have yet to leave; says who is here now. */
  callOthers(settled: Settled, residents: readonly Placement[], were: readonly string[]): readonly string[] {
    return this.others = this.othersFor(this.comingHome(settled, residents), residents, were);
  }

  /** Those from elsewhere who are here now. */
  get lendingAHand(): readonly string[] {
    return this.others;
  }

  /**
   * Has everybody who went to a battle since the player saw the camp last come home from it: those on their feet walk, and
   * whoever fell is carried. Whoever is hurt or healed in the camp itself goes to their bed, or away from it, on their own feet.
   */
  bringHome(settled: Settled, villagers: readonly Placement[]): void {
    const { plan, goings, homecoming, whereabouts } = this.needs;
    const { model, band, isInCamp } = settled;
    homecoming.keepOnly((brought) => isStillBrought(brought, model, band), (id) => this.canCarry(id, model));
    const { team, fell, ...hands } = this.comingHome(settled, villagers);
    this.bandNow = seenNow(model, whereabouts.seen.band);
    homecoming.bring(fell, { ...hands, areReady: !isInCamp });
    const walk = team.filter((id) => !fell.some((brought) => brought.id === id) && !homecoming.isBusy(id));
    goings.comeIn(band.fighters.filter(({ id }) => walk.includes(id)).map(({ id }) => id), (nth) => wayHome(plan, nth));
  }

  /** The player sees the camp: nobody who is here now comes home from anywhere again. */
  areSeen(): void {
    if (!this.bandNow) return;
    this.needs.whereabouts.seen.band = this.bandNow;
    this.bandNow = null;
  }

  /**
   * Who comes home from a battle since the player saw the camp last, whoever of them fell, and who can carry those: some
   * who went, and in the camp first the rest of the band, then villagers, who expect them at the gate of Hell.
   */
  private comingHome({ model, band, isInCamp }: Settled, villagers: readonly Placement[]): ComingHome {
    const { homecoming, whereabouts: { seen: { band: before } }, still } = this.needs;
    if (!before || still()) return NOBODY;
    const team = isInCamp ? [] : backSince(before, model);
    const fighters = leastMissed(band.fighters);
    const handsOf = (people: readonly Placement[]) => people.map(({ id }) => id).filter((id) => this.canCarry(id, model) && !homecoming.isBusy(id));
    return {
      team,
      fell: fallenSince(isInCamp ? before.fallen : fallenBefore(team, model), model, band).filter((brought) => (!isInCamp || "grave" in brought) && !homecoming.isCarried(brought.id)),
      inHell: handsOf(fighters.filter(({ id }) => team.includes(id))),
      inCamp: handsOf([...fighters.filter(({ id }) => !team.includes(id)), ...villagers]),
    };
  }

  private canCarry(id: string, { band }: CampSceneModel): boolean {
    const { figures, look } = this.needs;
    return figures.hasCampMoves(id) && (look.villager(id)?.lendsAHand ?? band.some((fighter) => fighter.id === id && !fighter.recovering));
  }

  /** Who has to come from elsewhere, as there are too few hands in the band and the camp to carry all who fell at once. */
  private othersFor({ fell, inHell, inCamp }: ComingHome, residents: readonly Placement[], were: readonly string[]): readonly string[] {
    const { homecoming, goings, figures, look } = this.needs;
    const live = new Set(residents.map(({ id }) => id));
    const stay = were.filter((id) => !live.has(id) && (homecoming.isBusy(id) || !goings.isInPlace(id)));
    const free = stay.filter((id) => !homecoming.isBusy(id));
    const missing = Math.max(0, handsFor(fell.length) - inHell.length - inCamp.length - free.length);
    const atHome = look.lendAHand.filter((id) => !live.has(id) && !stay.includes(id) && figures.hasCampMoves(id));
    return [...stay, ...atHome.slice(0, missing)];
  }
}
