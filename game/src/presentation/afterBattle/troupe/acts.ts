import type { Fate } from "../../../application/view/viewModel";
import { eased, within } from "../../../domain/shares";
import { emptyHanded, ON_THE_GROUND } from "../../camp/onFoot/layingDown";
import type { Act, Stance } from "../../camp/onFoot/performer";
import { LADEN } from "../../camp/onFoot/rooms";
import { between, standing, stays } from "../../camp/onFoot/walking";
import type { Standing } from "../../camp/road/ground";
import type { Limb, Pose } from "../../camp/road/poses";
import { POSES } from "../../camp/road/poses";

/** The arm that goes on holding what it holds while the other one does something. */
const RIGHT_ARM: Limb = { from: "clavicle_r", on: "spine_03" };
/** How long a move takes that is played once, in seconds. */
export const LASTS = { emptyPocket: 2.7, unpack: 3.3, exult: 1.8, goLimp: 1.6, tend: 5.17, throwDown: 1.5, talk: 2.93, refuse: 2.5, lookUp: 3.4, stamp: 1.8 } as const;
/** When, in a move that throws down what is in a pocket or in a pack, the hand opens, once for each thing, and when, in the one that throws down what both arms hold, these let go of it, in seconds. */
export const HAND_OPENS = { emptyPocket: [1.02, 2.14], unpack: [1.29, 2.73] } as const;
export const ARMS_OPEN = 0.66;
/** When, in the move that stamps something, the stamp comes down on it, in seconds. */
export const STAMP_FALLS = 0.72;
/** The clip that throws down what both arms hold. */
const THROW_DOWN = "carry-throw";
/** Down on a knee over somebody who lies on the ground, and up again. */
const TENDING: Pose = { ...POSES.stand, clip: "tend" };
/** At a desk with a stamp in their hand, waiting, and bringing it down. */
export const AT_DESK: Pose = { clip: "at-desk", holds: true, raised: 0 };
export const STAMPS: Pose = { ...AT_DESK, clip: "stamp" };
/** Finding something to look at in the sky, with free arms and with both round something. */
const LOOK_UP = "look-up";
const LOOKS_UP_LADEN: Pose = { ...LADEN.stands, clip: "carry-look-up" };
/** The moves somebody may play here besides standing: once on their feet, and as long as they are down. */
export const MOVES = {
  onFeet: ["walk", TENDING.clip, "unpack", "exult", POSES.talk.clip, ON_THE_GROUND.clip],
  fallen: ["cling", "go-limp", "get-up"],
  laden: [LADEN.stands.clip, LADEN.walk, THROW_DOWN],
  client: ["empty-pocket", POSES.refuse.clip, LADEN.stands.clip],
  declaring: [POSES.refuse.clip, LOOK_UP],
  declaringLaden: [LOOKS_UP_LADEN.clip],
  officer: [AT_DESK.clip, STAMPS.clip],
} as const;
/** From this far up, a fallen fighter sits rather than lies. */
const SITS = 0.25;
/** How long a move takes to be laid over how somebody stands, and to be left again, in seconds. */
const OVERLAID = 0.18;
/** Over a fallen fighter: how far through the move somebody is once they are down on a knee and busy, how long they take to get there, how long they are busy with it at most, and how long they take to rise, in seconds. */
const TENDS = { kneels: 0.16, busyUntil: 0.8, kneeling: 0.85, rising: 1.05 } as const;
/** How long it takes them to lay down what they hold, in seconds. */
const LAYING = 0.45;
/** How far on the way up each fate leaves a fallen fighter, from lying (0) to standing (1): the dead stay down, the wounded sit up; and how long the whole way up takes, in seconds. */
const GETS_UP: Readonly<Record<Fate, number>> = { dead: 0, wounded: 0.3, scarred: 1, recovered: 1 };
const WAY_UP = 1.7;

/** Lays down what they hold, to be taken up from `laid`, and kneels over a fallen fighter, then is busy with them for as long as it takes. */
export function kneels(at: Standing, laid: Standing = at): readonly [down: Act, busy: Act] {
  const over = (through: number, share: number): Stance => ({ ...standing(at, { ...TENDING, at: through }), putDown: { ...laid, share } });
  return [
    { lasts: TENDS.kneeling, at: (seconds) => over(eased(seconds / TENDS.kneeling) * TENDS.kneels, eased(seconds / LAYING)) },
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
        const up = eased(seconds / TENDS.rising);
        const taken = within((seconds - (TENDS.rising - LAYING)) / LAYING);
        return { ...from, pose: { ...from.pose, at: busy + (1 - busy) * up }, ...(from.putDown && { putDown: { ...from.putDown, share: 1 - eased(taken) } }) };
      },
    },
    stays(standing(from), 0),
  ];
}

/** Does something with one arm and the body, standing: it is laid over how they stand, while the other arm holds what it holds. */
function standingDoes(clip: string, lasts: number, keeps?: Limb): (at: Standing) => Act {
  return (at) => ({
    lasts,
    at: (seconds) => standing(at, { ...POSES.stand, over: [{ clip, at: seconds / lasts, share: eased(Math.min(seconds, lasts - seconds) / OVERLAID), ...(keeps && { keeps }) }] }),
  });
}

/** Throws what is in their pocket down before them, twice. */
export const emptiesPockets = standingDoes("empty-pocket", LASTS.emptyPocket, RIGHT_ARM);
/** Reaches over the shoulder into the pack on their back, and throws down what they take out of it, twice. */
export const unpacks = standingDoes("unpack", LASTS.unpack, RIGHT_ARM);
/** Throws down what they hold in both arms. */
export const throwsDown = (at: Standing): Act => ({
  lasts: LASTS.throwDown,
  at: (seconds) => standing(at, { ...LADEN.stands, clip: THROW_DOWN, at: seconds / LASTS.throwDown, loaded: seconds < ARMS_OPEN }),
});
/** Does something once with all of their body, standing there. */
const doesOnce = (pose: Pose, lasts: number) => (at: Standing): Act => ({ lasts, at: (seconds) => standing(at, { ...pose, at: seconds / lasts }) });
/** Says what there is to say, or says no to it. */
export const talks = doesOnce(POSES.talk, LASTS.talk);
export const refuses = doesOnce(POSES.refuse, LASTS.refuse);
/** Looks up at the sky, one way and the other, as if there were anything there. */
export const looksUp = standingDoes(LOOK_UP, LASTS.lookUp, RIGHT_ARM);
export const looksUpLaden = doesOnce(LOOKS_UP_LADEN, LASTS.lookUp);
/** Brings a stamp down on what lies on the desk. */
export const stamps = doesOnce(STAMPS, LASTS.stamp);
/** Raises what they hold to the sky. */
export const exults = standingDoes("exult", LASTS.exult);

/** Somebody who lies there. */
export interface Lying {
  readonly spot: Standing;
  /** Whether their body has the camp's moves: one without falls backwards in time to get up, and holds on to what it holds. */
  readonly hasMoves: boolean;
  /** Where they stand to take up what fell from their hands; null for whoever has nothing on the ground. */
  readonly laid: Standing | null;
}

const held = (clip: string, at: number): Pose => ({ clip, holds: true, raised: 0, at });
const upTo = (up: number, { hasMoves }: Lying): Pose => (hasMoves ? held("get-up", up) : held("death", 1 - up));
const withTheirs = (stance: Stance, { laid }: Lying): Stance => (laid ? emptyHanded(stance, laid) : stance);

export const lies = (lying: Lying): Stance => withTheirs(standing(lying.spot, upTo(0, lying)), lying);

/** Clings to life for as long as their fate is awaited. */
export const clings = (lying: Lying): Act => stays(lying.hasMoves ? { ...lies(lying), pose: { clip: "cling", holds: true, raised: 0 } } : lies(lying), 0);

/** Breathes their last. */
export const goesLimp = (lying: Lying): Act => lying.hasMoves ? { lasts: LASTS.goLimp, at: (seconds) => ({ ...lies(lying), pose: held("go-limp", seconds / LASTS.goLimp) }) } : stays(lies(lying), LASTS.goLimp);

/** Whether a fate has a fallen fighter on their feet again. */
export const isUpAfter = (fate: Fate): boolean => GETS_UP[fate] === 1;

/** Gets up as far as their fate lets them, turning to whoever looks on, or to what they are to take up from the ground. */
export function getsUp(lying: Lying, fate: Fate): Act {
  const { spot, laid } = lying;
  const reached = GETS_UP[fate];
  const looks = { ...spot, turn: isUpAfter(fate) && laid ? laid.turn : 0 };
  return {
    lasts: reached * WAY_UP,
    at(seconds) {
      const up = Math.min(reached, seconds / WAY_UP);
      return withTheirs(up >= 1 ? standing(looks) : standing(between(spot, looks, up), upTo(up, lying)), lying);
    },
  };
}

/** Whether somebody held so lies on the ground. */
export function isDown({ clip, at = 0 }: Pose): boolean {
  if (clip === "get-up") return at < SITS;
  return clip === "cling" || clip === "go-limp" || (clip === "death" && at > 1 - SITS);
}
