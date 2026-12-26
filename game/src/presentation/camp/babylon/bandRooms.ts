import { roundRoom } from "../../battle/room/room";
import type { Room } from "../../battle/room/room";
import type { Rooms } from "../onFoot/rooms";
import type { CampFigure } from "../road/campLook";
import type { CampBand } from "./campBand";

/** What somebody takes who has no figure to be measured, or not yet, in metres. */
const SOMEBODY = roundRoom(0.35, 1.8);

/** Knows how much room everybody in a band takes, all who look alike measured once for whatever they do. */
export function roomsOf(band: Pick<CampBand, "roomIn">, figureOf: (id: string) => CampFigure | null): Rooms {
  const measured = new Map<string, Room>();
  return (id, poses, but) => {
    const figure = figureOf(id);
    const key = JSON.stringify([figure, but, poses]);
    const room = measured.get(key) ?? (figure && band.roomIn(figure, poses, but));
    if (room) measured.set(key, room);
    return room ?? SOMEBODY;
  };
}
