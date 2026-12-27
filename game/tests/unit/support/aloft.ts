import type { CastMember } from "../../../src/presentation/camp/babylon/band/cast";
import type { CampBand } from "../../../src/presentation/camp/babylon/campBand";
import { LADDER_MOVES } from "../../../src/presentation/camp/onFoot/ladders";
import type { Present } from "./overlaps";
import { awayFrom } from "./solids";

/** What somebody climbs with, and stands on. */
const HANDS_AND_FEET = ["socket_hand_l", "socket_hand_r", "ball_l", "ball_r", "foot_l", "foot_r"] as const;
/** A hand's or a foot's length, in metres. */
const THEIR_SIZE = 0.2;
/** Whoever climbs has their knees, forearms and clothes against the ladder: so many small cubes they may be in it for that. */
const AGAINST_IT = 24;

/** How far somebody may be in the ladder they are on. */
export const onLadder = (clip: string): number => (LADDER_MOVES.includes(clip) ? AGAINST_IT : 0);

/** Whoever is on a ladder, or on the loft it leads up to, touches it with their hands and feet: the rest of them is to touch nothing. */
export function butForHandsAndFeet<Somebody extends Present>(somebody: Somebody, { id, loft }: Pick<CastMember, "id" | "loft">, band: Pick<CampBand, "jointOf">): Somebody {
  if (!loft) return somebody;
  return { ...somebody, body: awayFrom(somebody.body, HANDS_AND_FEET.flatMap((bone) => band.jointOf(id, bone) ?? []), THEIR_SIZE) };
}
