import type { Room } from "../../../battle/room/room";
import type { GroundPoint, Standing } from "../../road/ground";
import { firstFree } from "../placesRound";
import { roomThere } from "../rooms";
import type { Takes } from "../takingTurns";
import { HERE, taking } from "../takingTurns";

/** Those who come in together wait for their turn in rows of so many before where one comes in, so far apart, in metres. */
const COMING_IN = { perRow: 5, rows: 6, apart: 1.3 } as const;
const HEADING_IN = 180;

/** Where somebody new waits to come in: in nothing that takes these rooms, nor where any of those come by who go these `ways` already. */
export function entranceFor(room: Room, comesIn: GroundPoint, taken: readonly Room[], ways: readonly Takes[]): Standing {
  const places = Array.from({ length: COMING_IN.rows * COMING_IN.perRow }, (_, index) => {
    const off = index % COMING_IN.perRow;
    return { x: comesIn.x + (off % 2 === 0 ? -1 : 1) * Math.ceil(off / 2) * COMING_IN.apart, z: comesIn.z - Math.floor(index / COMING_IN.perRow) * COMING_IN.apart, turn: HEADING_IN };
  });
  const isPassed = (place: Standing) => {
    const there = taking(roomThere(room, place))(HERE);
    return ways.some((way) => way.some((at) => at.meets(there)));
  };
  const quiet = places.filter((place) => !isPassed(place));
  return firstFree(quiet.length > 0 ? quiet : places, room, taken)?.place ?? { ...comesIn, turn: HEADING_IN };
}
