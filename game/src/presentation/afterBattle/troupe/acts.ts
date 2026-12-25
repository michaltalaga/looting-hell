import type { Fate } from "../../../application/view/viewModel";
import type { Footing } from "../../battle/babylon/footwork";
import { FOOTINGS_A_SECOND } from "../../battle/babylon/footwork";
import type { Standing } from "../../camp/road/ground";
import { besideOf } from "../../camp/road/ground";
import type { Limb, Pose } from "../../camp/road/poses";
import { POSES } from "../../camp/road/poses";
import type { Act, Stance } from "./performer";

/** The arm that goes on holding what it holds while the other one does something. */
const RIGHT_ARM: Limb = { from: "clavicle_r", on: "spine_03" };
/** How long a move takes that is played once, in seconds. */
export const LASTS = { emptyPocket: 2.7, exult: 1.8, goLimp: 1.6, tend: 5.17 } as const;
/** The moves somebody may play here besides standing: once on their feet, and as long as they are down. */
export const MOVES = { onFeet: ["walk", POSES.tend.clip, "empty-pocket", "exult"], fallen: ["cling", "go-limp", "get-up"] } as const;
/** From this far up, a fallen fighter sits rather than lies. */
const SITS = 0.25;
/** How long a move takes to be laid over how somebody stands, and to be left again, in seconds. */
const OVERLAID = 0.18;
/** Over a fallen fighter: how far through the move somebody is once they are down on a knee and busy, how long they take to get there, how long they are busy with it at most, and how long they take to rise, in seconds. */
const TENDS = { kneels: 0.16, busyUntil: 0.8, kneeling: 0.85, rising: 1.05 } as const;
/** Where they lay what they hold: to their right, along the way they face, and how long that takes, in seconds. */
const LAID = { x: -0.42, out: 0.1, turn: 0, takes: 0.45 } as const;
/** How far on the way up each fate leaves a fallen fighter, from lying (0) to standing (1): the dead stay down, the wounded sit up; and how long the whole way up takes, in seconds. */
const GETS_UP: Readonly<Record<Fate, number>> = { dead: 0, wounded: 0.3, scarred: 1, recovered: 1 };
const WAY_UP = 1.7;

const standing = ({ x, z, turn }: Standing, pose: Pose = POSES.stand): Stance => ({ x, z, turn, pose });
const smooth = (share: number) => share * share * (3 - 2 * share);
const within = (share: number) => Math.min(1, Math.max(0, share));

/** Stands, or stays in any other pose, for so long. */
export const stays = (stance: Stance, lasts: number): Act => ({ lasts, at: () => stance });

/** Walks where these footings say. */
export function walks(footings: readonly Footing[]): Act {
  return {
    lasts: footings.length / FOOTINGS_A_SECOND,
    at(seconds) {
      const footing = footings[Math.min(footings.length - 1, Math.floor(seconds * FOOTINGS_A_SECOND))] as Footing;
      return standing(facing(footing), { ...POSES.stand, over: [{ clip: "walk", at: footing.round, share: footing.share }] });
    },
  };
}

/** Where a footing is, as things stand in the camp. */
export function facing({ x, z, heading }: Pick<Footing, "x" | "z" | "heading">): Standing {
  return { x, z, turn: 180 - (heading * 180) / Math.PI };
}

/** Lays down what they hold and kneels over a fallen fighter, then is busy with them for as long as it takes. */
export function kneels(at: Standing): readonly [down: Act, busy: Act] {
  const laid = besideOf(at, LAID);
  const over = (through: number, share: number): Stance => ({ ...standing(at, { ...POSES.tend, holds: true, at: through }), putDown: { ...laid, share } });
  return [
    { lasts: TENDS.kneeling, at: (seconds) => over(smooth(within(seconds / TENDS.kneeling)) * TENDS.kneels, smooth(within(seconds / LAID.takes))) },
    { lasts: (TENDS.busyUntil - TENDS.kneels) * LASTS.tend, at: (seconds) => over(TENDS.kneels + seconds / LASTS.tend, 1) },
  ];
}

/** Gets up from beside them, having bowed over them for so long, and takes up again what was laid down. */
export function rises(from: Stance, bows: number): readonly Act[] {
  const { at: busy = TENDS.busyUntil } = from.pose;
  return [
    stays(from, bows),
    {
      lasts: TENDS.rising,
      at(seconds) {
        const up = smooth(within(seconds / TENDS.rising));
        const taken = within((seconds - (TENDS.rising - LAID.takes)) / LAID.takes);
        return { ...from, pose: { ...from.pose, at: busy + (1 - busy) * up }, ...(from.putDown && { putDown: { ...from.putDown, share: 1 - smooth(taken) } }) };
      },
    },
    stays(standing(from), 0),
  ];
}

/** Does something with one arm and the body, standing: it is laid over how they stand, while the other arm holds what it holds. */
function standingDoes(clip: string, lasts: number, keeps?: Limb): (at: Standing) => Act {
  return (at) => ({
    lasts,
    at: (seconds) => standing(at, { ...POSES.stand, over: [{ clip, at: seconds / lasts, share: smooth(within(Math.min(seconds, lasts - seconds) / OVERLAID)), ...(keeps && { keeps }) }] }),
  });
}

/** Throws what is in their pocket into the chest before them, twice. */
export const emptiesPockets = standingDoes("empty-pocket", LASTS.emptyPocket, RIGHT_ARM);
/** Raises what they hold to the sky. */
export const exults = standingDoes("exult", LASTS.exult);

/** How somebody is held who lies there, whose body may have no moves of the camp's: such a one falls backwards in time to get up. */
export interface Lying {
  readonly spot: Standing;
  readonly hasMoves: boolean;
}

const held = (clip: string, at: number): Pose => ({ clip, holds: true, raised: 0, at });
const upTo = (up: number, { hasMoves }: Lying): Pose => (hasMoves ? held("get-up", up) : held("death", 1 - up));

export const lies = (lying: Lying): Stance => standing(lying.spot, upTo(0, lying));

/** Clings to life for as long as their fate is awaited. */
export const clings = (lying: Lying): Act => stays(lying.hasMoves ? standing(lying.spot, { clip: "cling", holds: true, raised: 0 }) : lies(lying), 0);

/** Breathes their last. */
export const goesLimp = (lying: Lying): Act => lying.hasMoves ? { lasts: LASTS.goLimp, at: (seconds) => standing(lying.spot, held("go-limp", seconds / LASTS.goLimp)) } : stays(lies(lying), LASTS.goLimp);

/** Gets up as far as their fate lets them, turning to whoever looks on. */
export function getsUp(lying: Lying, fate: Fate): Act {
  const { spot } = lying;
  const reached = GETS_UP[fate];
  return {
    lasts: reached * WAY_UP,
    at(seconds) {
      const up = Math.min(reached, seconds / WAY_UP);
      return up >= 1 ? standing({ ...spot, turn: 0 }) : standing({ ...spot, turn: spot.turn * (1 - up) }, upTo(up, lying));
    },
  };
}

/** Whether somebody held so lies on the ground. */
export function isDown({ clip, at = 0 }: Pose): boolean {
  if (clip === "get-up") return at < SITS;
  return clip === "cling" || clip === "go-limp" || (clip === "death" && at > 1 - SITS);
}
