import { doesOnce, RIGHT_ARM, standingDoes } from "../onFoot/onceDone";
import type { Act } from "../onFoot/performer";
import { LADEN, posesIn } from "../onFoot/rooms";
import { standing } from "../onFoot/walking";
import type { Standing } from "../road/ground";
import type { Pose } from "../road/poses";
import { POSES } from "../road/poses";
import type { Load } from "./loads";
import type { Thrown } from "./loot";

/** How long a move takes that is played once, in seconds. */
export const LASTS = { emptyPocket: 2.7, unpack: 3.3, throwDown: 1.5, talk: 2.93, refuse: 2.5 } as const;
/** When, in a move that throws down what is in a pocket or in a pack, the hand opens, once for each thing, and when, in the one that throws down what both arms hold, these let go of it, in seconds. */
export const HAND_OPENS = { emptyPocket: [1.02, 2.14], unpack: [1.29, 2.73] } as const;
const ARMS_OPEN = 0.66;
/** The clip that throws down what both arms hold. */
const THROW_DOWN = "carry-throw";
const UNPACK = "unpack";
/** The hand that takes things out of a pocket or a pack, and that money is put in, by its bone. */
export const TAKING_HAND = "hand_l";

/** Both arms out for a thing, which is drawn on its own on its way there. */
export const ARMS_OUT: Pose = { ...LADEN.stands, loaded: false };

/** Throws what is in their pocket to whoever stands before them, twice. */
export const emptiesPockets = standingDoes("empty-pocket", LASTS.emptyPocket, RIGHT_ARM);
/** Reaches over the shoulder into the pack on their back, and throws down what they take out of it, twice. */
const unpacks = standingDoes(UNPACK, LASTS.unpack, RIGHT_ARM);
/** Throws down what they hold in both arms. */
const throwsDown = (at: Standing): Act => ({
  lasts: LASTS.throwDown,
  at: (seconds) => standing(at, { ...LADEN.stands, clip: THROW_DOWN, at: seconds / LASTS.throwDown, loaded: seconds < ARMS_OPEN }),
});
/** Says what there is to say, or says no to it. */
export const talks = doesOnce(POSES.talk, LASTS.talk);
export const refuses = doesOnce(POSES.refuse, LASTS.refuse);

/** The moves it takes to have word for the client, and to be the client. */
export const HANDING_MOVES = { speaks: [POSES.talk.clip], receives: ["empty-pocket", POSES.refuse.clip, LADEN.stands.clip, LADEN.walk] } as const;
/** The moves it takes to throw down what somebody has. */
export const movesOfThrowing = ({ inArms, inPack }: Load): readonly string[] => [...(inArms === null ? [] : [THROW_DOWN]), ...(inPack.length === 0 ? [] : [UNPACK])];

const SOMEWHERE: Standing = { x: 0, z: 0, turn: 0 };
/** What somebody shows as they empty their pack, and as they throw down what is in their arms. */
export const posesOfThrowing = ({ inArms, inPack }: Load): readonly Pose[] => [...(inArms === null ? [] : posesIn(throwsDown(SOMEWHERE))), ...(inPack.length === 0 ? [] : posesIn(unpacks(SOMEWHERE)))];

/** What is let go of, and how long after its bearer begins, in seconds. */
type Drop = Pick<Thrown, "find" | "fromArms"> & { readonly after: number };

/** All that somebody throws down who stands there: what is in their arms, then what is in their pack, two things at a time. */
export function throwsAll({ inArms, inPack }: Load, at: Standing): { readonly acts: readonly Act[]; readonly drops: readonly Drop[] } {
  const first = inArms === null ? [] : [throwsDown(at)];
  const since = first.reduce((sum, { lasts }) => sum + lasts, 0);
  const rounds = Math.ceil(inPack.length / HAND_OPENS.unpack.length);
  return {
    acts: [...first, ...Array.from({ length: rounds }, () => unpacks(at))],
    drops: [
      ...(inArms === null ? [] : [{ find: inArms, fromArms: true, after: ARMS_OPEN }]),
      ...inPack.map((find, index) => ({ find, fromArms: false, after: since + Math.floor(index / HAND_OPENS.unpack.length) * LASTS.unpack + (HAND_OPENS.unpack[index % HAND_OPENS.unpack.length] as number) })),
    ],
  };
}
