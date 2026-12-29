import type { Footprint } from "../../../domain/battle/footprint";
import type { Point } from "../../../domain/battle/point";
import { METRES_A_STEP } from "../../../domain/battle/point";
import type { Seating } from "../../../domain/battle/ports/seating";

/** By how many degrees one way to turn a thing differs from the next: so finely that things stand as they happen to. */
const TURN_BY = 15;

/** Where fighters go anywhere, things stand anywhere too, turned any way, whatever their shape: there are no cells for them to fit into. */
export class FreeSeating implements Seating {
  readonly turns = Array.from({ length: 360 / TURN_BY }, (_, index) => index * TURN_BY);
  /** Small things are left together on as much ground as one fighter takes. */
  readonly cellRadius = METRES_A_STEP / 2;

  middleNear(at: Point): Point {
    return at;
  }

  seats(footing: Footprint): readonly Footprint[] {
    return [footing];
  }

  seatsJoining(ground: Footprint): readonly Footprint[] {
    return [ground];
  }
}
