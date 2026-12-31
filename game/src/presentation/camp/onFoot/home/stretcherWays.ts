import type { Room } from "../../../battle/room/room";
import type { RoadPlan } from "../../road/roadPlan";
import type { Gone, Route } from "../carrying";
import { movesOf } from "../carrying/moves";
import type { MishapKind } from "../mishaps/mishap";
import type { Start } from "../routes";
import { BEHIND, BY_STRETCHER, fetchedFrom, LIE_IN_SIGHT, startOf } from "../routes";
import type { Bearer, Carried } from "../stretcher";
import { APART, waitingOn } from "../stretcher";
import type { Obstacle } from "../wayRound";
import type { Comers, Homecomer } from "./comers";
import { isHome } from "./comers";

/** How often along its way it is looked at how much room a stretcher takes, in metres. */
const SWEPT = 0.4;

export const carriedOf = ({ brought, place }: Pick<Homecomer, "brought" | "place">): Carried => ({ id: brought.id, isDead: place.isForTheDead });

/** Which way each stretcher goes, from the gate of Hell or from where somebody lies there to where they belong. */
export class StretcherWays {
  private readonly plan: RoadPlan;
  private readonly comers: Comers;
  private readonly inTheWayOf: (id: string) => readonly Obstacle[];
  private readonly mayGoWrong: (comer: Homecomer) => MishapKind | null;

  /** `inTheWayOf`: what this one of the band has to go round; `mayGoWrong`: what goes wrong with somebody's stretcher unless something does with another's, nothing unless told otherwise. */
  constructor(plan: RoadPlan, comers: Comers, inTheWayOf: (id: string) => readonly Obstacle[], mayGoWrong: (comer: Homecomer) => MishapKind | null = () => null) {
    this.plan = plan;
    this.comers = comers;
    this.inTheWayOf = inTheWayOf;
    this.mayGoWrong = mayGoWrong;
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
    const { bearers, lies, isSentFor, doing } = comer;
    if (doing !== "waits" || lies === null || (lies >= LIE_IN_SIGHT && !isSentFor)) return null;
    return waitingOn(carriedOf(comer), bearers, this.startFor(comer));
  }

  /** The moves it takes of one of the two who bring somebody, whatever comes of it on the way and there. */
  movesFor(comer: Homecomer, bearer: Bearer): readonly string[] {
    return [...movesOf(bearer).all, ...comer.place.setDown.movesOf(bearer), ...(this.goesWrong(comer)?.movesOf(bearer) ?? [])];
  }

  /** Which way somebody is brought, round what is there now, from the gate of Hell or from where they have come to, and what goes wrong on it. */
  routeOf(comer: Homecomer, index: number, gone?: Gone): Route {
    const before = this.comers.boundLike(comer, index).filter((other) => !isHome(other)).length;
    const inTheWay = this.inTheWayOf(comer.brought.id);
    const route = comer.place.wayThere(inTheWay, before, { start: this.startFor(comer), gone });
    return { ...route, mishap: this.goesWrong(comer)?.on(route, gone?.along ?? route.from, inTheWay) ?? undefined };
  }

  /** What goes wrong with somebody's stretcher: once at most among all who are brought home, also where more fall while others are still on their way. */
  private goesWrong(comer: Homecomer): MishapKind | null {
    const isAnotherOne = this.comers.all.some(({ brought, carrying }) => brought.id !== comer.brought.id && carrying?.goesWrong);
    return isAnotherOne ? null : this.mayGoWrong(comer);
  }

  /** All the room that those with this stretcher take on their whole way there, with nobody to wait for. */
  sweptTo(comer: Homecomer): readonly Room[] {
    return sweptOn(this.routeOf(comer, 0));
  }
}

/** All the room a stretcher goes through on its way. */
function sweptOn({ way }: Route): readonly Room[] {
  const looks = Array.from({ length: Math.ceil((way.long - APART) / SWEPT) + 1 }, (_, look) => Math.min(way.long, APART + look * SWEPT));
  return looks.map((along) => BY_STRETCHER.map((slice) => ({ ...slice, from: way.at(way.behind(along, APART)), to: way.at(along) })));
}
