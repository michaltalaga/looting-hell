import { eased, shareOf } from "../../../../domain/shares";
import { BESIDE_GRAVE } from "../../road/cemetery";
import type { Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import { POSES } from "../../road/poses";
import { EMPTY_HANDED } from "../bearing";
import { stepsAside } from "../carrying/aside";
import type { DeedSoFar, Two } from "../carrying/deed";
import { FACING_IT, movesOf } from "../carrying/moves";
import { Together } from "../carrying/together";
import { STROLL } from "../rooms";
import type { Bearers } from "../stretcher";
import { FROM_ITS_MIDDLE, middleOf } from "../stretcher";
import { plays, standing, stays } from "../walking";
import type { SetDown, SettingDown } from "./settingDown";

/** A stretcher that is tipped, and whoever lay on it. */
export interface Tipped {
  /** How far it leans as the hands that hold it do, from not at all, level from side to side, to 1. */
  readonly leans: number;
  /** How far it has turned over to its left since they let go of it, in degrees. */
  readonly turnedOver: number;
  readonly rider: Spilled;
}

/** Whoever slides off a stretcher. To its left is more than 0 here, to its right less. */
export interface Spilled {
  /** How far they have slid, in metres. */
  readonly slid: number;
  /** How far they are on their way from the stretcher to where they come to lie, from 0 to 1, and how far they have turned over on it, in degrees. */
  readonly loose: number;
  readonly turnedOver: number;
  /** Where they come to lie: so far beside the stretcher's middle, and so deep in the ground, in metres. */
  readonly aside: number;
  readonly sunk: number;
  /** Where the middle of the stretcher was as they fell off it; where it is now when left out. */
  readonly from?: Standing;
  /** How far they are in the arms of the two who carry them, and no longer there, from 0 to 1; not at all when left out. */
  readonly borne?: number;
}

/**
 * When what happens as they tip it, in seconds, as the move has it (`pipeline/handling/tipping.py`): the dead begin to slide,
 * leave the stretcher and lie in their grave; the stretcher is thrown in after them, and lies there too; and all is over.
 */
const TIPPING = { slides: 1.0, leaves: 1.42, lands: 1.98, flung: 3.08, clatters: 3.6, lasts: 4.7 } as const;
/** How far they slide before they fall, in metres. */
const SLIDES = 0.3;
/** They come to lie on their face, not quite, and the stretcher upside down on them, not quite either: so far turned over, in degrees, and so deep, in metres. */
const LIE = { turnedOver: 172, sunk: 0.92 } as const;
const LITTER_LIES = { turnedOver: 168, sunk: 0.86 } as const;
/** They tip it from so far to the right of the grave's middle, which leaves the priest room between it and the next grave, and whoever falls comes to lie so far to the left of there, in metres. */
const BESIDE = 0.15;
const LANDS = 0.25;
/** They look at each other over the stretcher for so long at least before they tip it, in seconds. */
const LOOKS = 0.3;

/** The moves they tip it with, and those they lift it with, facing each other. */
const TIPS: Bearers<string> = { front: "bear-facing-tip", rear: "bear-rear-tip" };
const LIFTS: Bearers<string> = { front: FACING_IT.lowering, rear: movesOf("rear").lowering };

/** What falls gets there ever faster. */
const fallen = (seconds: number, from: number, to: number) => shareOf(seconds, from, to) ** 2;

/**
 * Beside the open grave they put it down, and the one in front turns round to it. They lift it again, face to face, carry it
 * over to the grave and wait until the dead are blessed. Then they tip them in, shake the stretcher out, throw it in as well,
 * and slap the dust off their hands.
 */
export const TIPPED: SettingDown = {
  isForGood: true,
  beside: BESIDE_GRAVE,
  over: BESIDE_GRAVE - BESIDE,
  movesOf: (bearer) => [TIPS[bearer], POSES.stand.clip, ...(bearer === "front" ? [...Object.values(FACING_IT), STROLL.walk] : [])],
  doneBy: (two) => tippedBy(two, BESIDE_GRAVE - BESIDE),
};

/** `over`: how far to its left they carry it before they tip it, in metres. */
function tippedBy(two: Two, over: number): SetDown {
  const together = new Together(two);
  together.lowers();
  together.standUp();
  const opposite = besideOf(middleOf(two.places), { x: 0, out: FROM_ITS_MIDDLE.rear, turn: 180 });
  together.next((bearer, at) => (bearer === "front" ? two.goes.front(at, [opposite], opposite.turn, EMPTY_HANDED) : stays(at, 0)));
  together.takeUp(LIFTS);
  const sets = together.next((bearer, at) => (bearer === "front" ? stepsAside(at, FACING_IT.aside, -over) : stepsAside(at, movesOf(bearer).aside, over)));
  const waits = together.next((bearer, at) => stays(standing(at, { clip: bearer === "front" ? FACING_IT.standing : movesOf(bearer).standing, holds: false, raised: 0 }), LOOKS));
  const tips = together.next((bearer, at) => plays(at, TIPS[bearer], TIPPING.lasts));
  return {
    lasts: together.lasts,
    isDownAfter: tips + TIPPING.lands,
    waitsAfter: waits + LOOKS / 2,
    at(seconds) {
      const stances = together.at(seconds);
      const come = { stances, over: over * eased(shareOf(seconds, sets, waits)) };
      return seconds < tips ? { ...come, held: together.held(seconds) } : { ...come, ...thrownIn(seconds - tips) };
    },
  };
}

/** The dead and the stretcher, so many seconds after they begin to tip it. */
function thrownIn(seconds: number): Omit<DeedSoFar, "stances"> {
  const { slides, leaves, lands, flung, clatters } = TIPPING;
  return {
    held: 1 - fallen(seconds, flung, clatters),
    sunk: LITTER_LIES.sunk,
    tips: {
      leans: 1,
      turnedOver: LITTER_LIES.turnedOver * shareOf(seconds, flung, clatters),
      rider: { slid: SLIDES * fallen(seconds, slides, leaves), loose: fallen(seconds, leaves, lands), turnedOver: LIE.turnedOver * eased(shareOf(seconds, leaves - 0.1, lands)), aside: LANDS, sunk: LIE.sunk },
    },
  };
}
