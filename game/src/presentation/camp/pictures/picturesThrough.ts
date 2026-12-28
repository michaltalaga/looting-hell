import type { PictureRoom } from "../../ui/piece";
import type { CampPictures } from "../campScene";

/** Asks for one picture, for whatever place it is to go in. */
export type AskPicture = (room: PictureRoom) => Promise<string | null>;

/** The same pictures, each asked for through `each`: it may hold one back, ask for it for another place, or not ask at all. */
export function picturesThrough(from: CampPictures, each: (room: PictureRoom, ask: AskPicture) => Promise<string | null>): CampPictures {
  return {
    fighter: (look, fighter, wounded, room) => each(room, (asked) => from.fighter(look, fighter, wounded, asked)),
    turntable: (look, fighter, wounded) => from.turntable(look, fighter, wounded),
    relic: (look, lootId, room) => each(room, (asked) => from.relic(look, lootId, asked)),
    weapon: (look, equipmentId, room) => each(room, (asked) => from.weapon(look, equipmentId, asked)),
  };
}
