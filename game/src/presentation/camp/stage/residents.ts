import type { CampSceneModel } from "../campScene";
import type { CampBearers, Found } from "../components/bearers";
import { thingsWithComponents, villagersWithComponents } from "../components/bearersInCamp";
import type { Stance } from "../onFoot/performer";
import type { BuildingSites } from "../raising/buildingSites";
import type { BandArrangement, LivelyPlace, Placement } from "../road/arrangeBand";
import { arrangeVillagers } from "../road/arrangeVillagers";
import type { CampLook } from "../road/campLook";
import { layCemetery } from "../road/cemetery";
import type { RoadPlan } from "../road/roadPlan";
import type { Whereabouts } from "../road/whereabouts";
import type { CampModels } from "./campModels";
import type { Cemetery } from "./cemetery";
import { Thieving } from "./thieving";

/** What those who live in a camp need of it. */
interface TheirCamp {
  readonly models: CampModels;
  readonly plan: RoadPlan;
  readonly look: CampLook;
  readonly whereabouts: Whereabouts;
  readonly bearers: CampBearers;
  readonly sites: BuildingSites;
  readonly cemetery: Cemetery;
  /** How somebody is now, by their id; null while they aren't seen. */
  readonly stanceOf: (id: string) => Stance | null;
}

/** Those who live in a camp without being in the band: where each of them belongs, and what one of them steals. */
export class Residents {
  readonly thieving: Thieving;
  private readonly camp: TheirCamp;

  constructor(camp: TheirCamp) {
    this.camp = camp;
    this.thieving = new Thieving({ ...camp, isLeftAlone: (there) => this.isLeftAlone(there) });
  }

  /** Finds each of them something to do in the camp as it is from now on, and says who and what has components there. */
  settle({ dead, drolleries, finds, lastBattle }: Pick<CampSceneModel, "dead" | "drolleries" | "finds" | "lastBattle">, buildings: readonly LivelyPlace[], { bedsides }: Pick<BandArrangement, "bedsides">): readonly Placement[] {
    const { look, bearers, stanceOf } = this.camp;
    const there = { buildings, cemetery: layCemetery(dead.length), drolleries, dead: dead.map(({ id }) => id) };
    const villagers = arrangeVillagers(look, { ...there, bedsides });
    bearers.settle([...thingsWithComponents(look, there), ...villagersWithComponents(look, villagers.map(({ id }) => id), stanceOf)]);
    return this.thieving.settle({ finds, lastBattle }, villagers);
  }

  /** Whether nobody is at work there: at a grave, or on a building that goes up or comes down. */
  private isLeftAlone({ id, whose }: Pick<Found<"robbed">, "id" | "whose">): boolean {
    const { sites, cemetery, whereabouts } = this.camp;
    return whose === undefined ? !sites.isBusy(id) : cemetery.isLeftAlone(whose, whereabouts.seen.band?.fallen.dead ?? null);
  }
}
