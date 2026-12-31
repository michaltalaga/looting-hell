import type { CampBearers } from "../../components/bearers";
import type { RoadPlan } from "../../road/roadPlan";
import type { Goings } from "../goings";
import type { MarkerPaths } from "../gravestones";
import { Homecoming } from "../homecoming";
import type { Bearer, Steps } from "../stretcher";
import { middleOf } from "../stretcher";
import type { Obstacle } from "../wayRound";
import type { Eulogize } from "./blessings";
import type { BurialHelpers } from "./burials";
import { Burials } from "./burials";
import { Comers } from "./comers";
import { OnStretchers } from "./onStretchers";
import type { SickbedHelpers } from "./sickbeds";
import { Sickbeds } from "./sickbeds";
import { StretcherWays } from "./stretcherWays";
import type { HasDrollery } from "./whatGoesWrong";
import { whatGoesWrong } from "./whatGoesWrong";

/** Whoever helps with those brought home, by their ids; null where there is nobody. */
export interface Helpers extends BurialHelpers, SickbedHelpers {}

/** What bringing somebody home needs of the camp. */
export interface HomecomingPaths {
  readonly plan: RoadPlan;
  readonly goings: Goings;
  /** How somebody walks with the moves of a bearer; null while they haven't all of them at hand, and for one who has no such moves. */
  stepsOf(id: string, bearer: Bearer): Steps | null;
  /** Whether somebody has all of these moves at hand; those they lack are made ready. */
  hasReady(id: string, moves: readonly string[]): boolean;
  /** Whether anybody has still to come home on their own feet, whom nobody sees yet: the stretchers let them all by first. */
  isAnybodyToCome(): boolean;
  /** What this one of the band has to go round. */
  inTheWayOf(id: string): readonly Obstacle[];
  /** Whoever helps with those brought home here. */
  helpers(): Helpers;
  readonly markers: MarkerPaths;
  readonly hasDrollery: HasDrollery;
  readonly eulogize: Eulogize;
  /** Who and what has components in the camp. */
  readonly bearers: CampBearers;
}

/** Those who are brought home, and each kind of place they are brought to. */
export interface BroughtHome {
  readonly homecoming: Homecoming;
  readonly burials: Burials;
  readonly sickbeds: Sickbeds;
}

/** Puts together all that brings those who fell home, the dead to the cemetery and the wounded to their beds. A new kind of place is one more here. */
export function broughtHome(paths: HomecomingPaths): BroughtHome {
  const { plan, goings, markers, hasDrollery, eulogize, bearers } = paths;
  const onStretchers = new OnStretchers(bearers, (comer) => homecoming.stanceOf(comer.brought.id) ?? middleOf(ways.startFor(comer)));
  const comers = new Comers((all) => onStretchers.see(all));
  const ways = new StretcherWays(plan, comers, (id) => paths.inTheWayOf(id), whatGoesWrong(bearers, hasDrollery));
  const helpers = () => paths.helpers();
  const burials = new Burials({ plan, goings, comers, helpers, markers, hasDrollery, eulogize });
  const sickbeds = new Sickbeds({ plan, goings, comers, ways, helpers });
  const homecoming: Homecoming = new Homecoming({ goings, comers, ways, places: [burials, sickbeds], stepsOf: (id, bearer) => paths.stepsOf(id, bearer), hasReady: (id, moves) => paths.hasReady(id, moves), isAnybodyToCome: () => paths.isAnybodyToCome() });
  return { homecoming, burials, sickbeds };
}
