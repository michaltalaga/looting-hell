import { roundRoom } from "../../../src/presentation/battle/room/room";
import { Goings } from "../../../src/presentation/camp/onFoot/goings";
import { apart } from "../../../src/presentation/camp/onFoot/wayRound";
import type { Placement } from "../../../src/presentation/camp/road/arrangeBand";
import { glideAlong } from "../../../src/presentation/figures/footwork";

/** So often everything goes on, in seconds, and longer than anybody needs to get anywhere. */
const LOOK = 0.1;
const LONG = 300;
/** Whoever is this near to a place is there, in metres. */
const SAME = 0.05;
const SLIM = roundRoom(0.25, 1.8);

export interface OnFootWorld {
  readonly goings: Goings;
  /** Everything goes on by a tenth of a second. */
  readonly pass: () => void;
  /** Lets time pass until something is so, and says for how long that was; fails if it never is. */
  readonly until: (isSo: () => boolean, seconds?: number) => number;
  readonly isWhereTheyBelong: (id: string) => boolean;
  readonly isEverybodyHome: () => boolean;
}

/** People who all take the same little room and glide along their ways, with nothing in the way of them, where they belong; `goesOn` has whatever else there is go on, and `isMeasured` says whether it is known how much room somebody takes at their work. */
export function onFootWorld(places: readonly Placement[], { goesOn, isMeasured = () => true }: { readonly goesOn: (seconds: number) => void; readonly isMeasured?: () => boolean }): OnFootWorld {
  const goings = new Goings({
    walker: (_id, from, way, { gait: { rounds }, turn, past }) => [glideAlong({ x: from.x, z: from.z, heading: ((180 - from.turn) * Math.PI) / 180 }, way, { rounds, heading: ((180 - turn) * Math.PI) / 180, past })],
    hasReady: () => true,
    rooms: Object.assign(() => SLIM, { knows: (_id: string, _poses: unknown, but?: "hands") => !but || isMeasured() }),
    things: () => [],
  });
  goings.settle({ fighters: places, villagers: [], beds: [] }, null);
  const pass = () => {
    goesOn(LOOK);
    goings.pass(LOOK);
  };
  const isWhereTheyBelong = (id: string) => {
    const [own, now] = [goings.ownPlaceOf(id), goings.stanceOf(id)];
    return own !== null && now !== null && apart(own, now) < SAME;
  };
  return {
    goings,
    pass,
    until: (isSo, seconds = LONG) => {
      for (let now = 0; now < seconds; now += LOOK) {
        if (isSo()) return now;
        pass();
      }
      throw new Error("It never was");
    },
    isWhereTheyBelong,
    isEverybodyHome: () => places.every(({ id }) => isWhereTheyBelong(id)),
  };
}
