import type { Room } from "../../battle/room/room";
import { roundRoom } from "../../battle/room/room";
import type { Laid } from "../onFoot/layingDown";
import type { Rooms } from "../onFoot/rooms";
import type { CampFigure } from "../road/campLook";
import type { Pose } from "../road/poses";
import type { CampBand } from "./campBand";
import type { LaidDown } from "./laidDown";

/** What somebody takes who has no figure to be measured, or not yet, in metres. */
const SOMEBODY = roundRoom(0.35, 1.8);

/** Knows how much room everybody in a band takes, all who look alike measured once for whatever they do, and whether that has been done yet. */
export function roomsOf(band: Pick<CampBand, "roomIn">, figureOf: (id: string) => CampFigure | null): Rooms & { knows(id: string, poses: readonly Pose[], but?: "hands"): boolean } {
  type Measured = Map<string, Room | null>;
  const byLooks = new Map<string, Measured>();
  // Rooms are asked for many thousand times a second, and it takes longer to compare all of a figure than all that it does.
  const byFigure = new WeakMap<CampFigure, Measured>();
  const measuredOf = (figure: CampFigure): Measured => {
    const known = byFigure.get(figure);
    if (known) return known;
    const looks = JSON.stringify(figure);
    const measured: Measured = byLooks.get(looks) ?? new Map();
    byLooks.set(looks, measured);
    byFigure.set(figure, measured);
    return measured;
  };
  const keyOf = (poses: readonly Pose[], but?: "hands") => JSON.stringify([but, poses]);
  const rooms: Rooms = (id, poses, but) => {
    const figure = figureOf(id);
    if (!figure) return SOMEBODY;
    const [measured, key] = [measuredOf(figure), keyOf(poses, but)];
    if (!measured.has(key)) {
      const room = band.roomIn(figure, poses, but);
      if (room === "waiting") return SOMEBODY;
      measured.set(key, room);
    }
    return measured.get(key) ?? SOMEBODY;
  };
  const knows = (id: string, poses: readonly Pose[], but?: "hands") => {
    const figure = figureOf(id);
    return !figure || measuredOf(figure).has(keyOf(poses, but));
  };
  return Object.assign(rooms, { knows });
}

/** Knows how much room what each of a band holds takes once it is laid on the ground; none before that can be worked out. */
export function laidOf(laidDown: Pick<LaidDown, "room" | "roomOnItsWay">, figureOf: (id: string) => CampFigure | null): Laid {
  const laid = (id: string): Room => {
    const figure = figureOf(id);
    const room = figure ? laidDown.room(figure) : [];
    return room === "waiting" ? [] : room;
  };
  const onItsWay: Laid["onItsWay"] = (id, stance) => {
    const figure = figureOf(id);
    return figure ? laidDown.roomOnItsWay(figure, stance) : [];
  };
  return Object.assign(laid, { onItsWay });
}
