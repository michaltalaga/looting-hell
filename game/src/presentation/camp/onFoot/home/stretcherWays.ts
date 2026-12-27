import type { Room } from "../../../battle/room/room";
import { graveOf } from "../../road/cemetery";
import type { RoadPlan } from "../../road/roadPlan";
import type { Carried, Gone, Route } from "../carrying";
import { APART, waitingOn } from "../carrying";
import type { Start } from "../routes";
import { BEHIND, BY_STRETCHER, fetchedFrom, LIE_IN_SIGHT, startOf, wayToBed, wayToGrave } from "../routes";
import type { Obstacle } from "../wayRound";
import type { Comers, Homecomer } from "./comers";
import type { Brought } from "./trips";

/** How often along its way it is looked at how much room a stretcher takes, in metres. */
const SWEPT = 0.4;

export const carriedOf = (brought: Brought): Carried => ({ id: brought.id, isDead: "grave" in brought });

/** Which way each stretcher goes, from the gate of Hell or from where somebody lies there to their bed or their grave. */
export class StretcherWays {
  private readonly plan: RoadPlan;
  private readonly comers: Comers;
  private readonly inTheWayOf: (id: string) => readonly Obstacle[];

  /** `inTheWayOf`: what this one of the band has to go round. */
  constructor(plan: RoadPlan, comers: Comers, inTheWayOf: (id: string) => readonly Obstacle[]) {
    this.plan = plan;
    this.comers = comers;
    this.inTheWayOf = inTheWayOf;
  }

  /** Where the next one lies who is to be fetched: further up than all who still lie at the gate of Hell, so that they aren't in anybody's way. */
  get nextToLie(): number {
    return 1 + Math.max(-1, ...this.comers.all.filter(({ doing, carrying }) => doing === "waits" || (doing === "carried" && (carrying?.gone ?? 0) < BEHIND)).map(({ lies }) => lies ?? -1));
  }

  /** Where their bearers stand as they set off. */
  startFor({ lies }: Homecomer): Start {
    return lies === null ? startOf(this.plan) : fetchedFrom(this.plan, lies);
  }

  /** Whoever lies at the gate of Hell until they are fetched, and the stretcher under them; null for anybody else, and for one there is no room for in sight until their bearers come. */
  waitingOf(comer: Homecomer): ReturnType<typeof waitingOn> | null {
    const { brought, bearers, lies, isSentFor, doing } = comer;
    if (doing !== "waits" || lies === null || (lies >= LIE_IN_SIGHT && !isSentFor)) return null;
    return waitingOn(carriedOf(brought), bearers, this.startFor(comer));
  }

  /** Which way somebody is brought, round what is there now, from the gate of Hell or from where they have come to. */
  routeOf(comer: Homecomer, index: number, gone?: Gone): Route {
    const { brought } = comer;
    const from = { start: this.startFor(comer), gone };
    const around = this.inTheWayOf(brought.id);
    const inLine = this.comers.boundLike(comer, index).filter((other) => !this.comers.isHome(other)).length;
    return "grave" in brought ? wayToGrave(this.plan, graveOf(brought.grave), around, Math.max(0, inLine - 1), from) : wayToBed(this.plan, brought.bed, around, inLine > 0 ? inLine - 1 : null, from);
  }

  /** All the room that those take who are brought to a bed, on their whole way there. */
  get toBeds(): readonly Room[] {
    return this.comers.boundForBeds.flatMap((comer) => sweptOn(this.routeOf(comer, 0)));
  }
}

/** All the room a stretcher goes through on its way. */
function sweptOn({ way }: Route): readonly Room[] {
  const looks = Array.from({ length: Math.ceil((way.long - APART) / SWEPT) + 1 }, (_, look) => Math.min(way.long, APART + look * SWEPT));
  return looks.map((along) => BY_STRETCHER.map((slice) => ({ ...slice, from: way.at(way.behind(along, APART)), to: way.at(along) })));
}
