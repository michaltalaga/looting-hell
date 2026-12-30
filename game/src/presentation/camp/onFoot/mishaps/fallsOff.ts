import { eased, shareOf } from "../../../../domain/shares";
import { linesApart } from "../../../battle/room/lines";
import type { GroundPoint, Standing } from "../../road/ground";
import { besideOf } from "../../road/ground";
import { BRIDGE, STREAM } from "../../road/roadPlan";
import type { Route } from "../carrying";
import type { Deed, Two } from "../carrying/deed";
import { Together } from "../carrying/together";
import type { RoundedWay } from "../roundedWay";
import type { Spilled } from "../settingDown/tipped";
import type { Bearer } from "../stretcher";
import { APART, byBearer, FROM_ITS_MIDDLE, middleAt } from "../stretcher";
import { plays } from "../walking";
import type { Obstacle } from "../wayRound";
import { apart } from "../wayRound";
import { besideWhoLies, LIFTING_MOVES, liftsBack } from "./liftingBack";
import type { Distraction, Mishap, MishapKind, MishapSoFar } from "./mishap";
import type { Stares } from "./staring";
import { staresOf, turnedTo } from "./staring";

/** From where to where they stare at something, in metres along the way from where somebody is lost over it: that is what tips the stretcher. */
const STARES: Stares = { from: -3.6, whole: -1.8, until: 1.9, back: 3.4 };
/** From where on somebody slides, leaves the stretcher, hits the ground on their side and has rolled onto their back there, in metres along the way from where they are lost; and from where on there is no stopping for anybody. */
const FALLS = { held: -1.4, slides: -0.9, leaves: -0.1, lands: 0.6, lies: 1.15 } as const;
/** They go on so much further before they find out, in metres; and how long that takes them, in seconds, as the move was made (`pipeline/handling/spilling.py`). */
const UNNOTICED = 6.5;
const FINDS = 3.0;
/** How far they slide before they fall, and how far beside the stretcher's middle they come to lie, in metres; and how far they have turned over as they hit the ground, in degrees. */
const SLIDES = 0.3;
const LIES = 0.78;
const ON_THEIR_SIDE = 100;
/** How far somebody reaches who lies there, to their head and to their feet, in metres. */
const REACHES = 0.95;

/** Both have turned to what they stare at once the stretcher's middle is so far past it, in metres: there somebody is lost. Where that place is taken, or they wait there, it is so much sooner or later. */
const PAST_IT = 0.5;
const ELSEWHERE = [0, 0.5, -0.5, 1, -1, 1.5, 2] as const;
/** It is over so far before they come to a place where they wait, and begins so far past one, in metres. */
const CLEAR_OF_WAITING = 0.5;

const findsOut = (bearer: Bearer) => `bear-${bearer}-finds`;

/**
 * Both who carry somebody stare at something they come by, turned right round at the waist, so that the stretcher tips over
 * to its other side, and whoever lies on it falls off. They carry it on empty for a while, find out, walk back the way
 * they came, backwards, lift them on again and go on. `distractions`: what there is to stare at in the camp now; it is the
 * first of them that they come near enough to and that there is room by.
 */
export const fallsOff = (distractions: () => readonly Distraction[]): MishapKind => ({
  movesOf: (bearer) => [...staresOf(bearer), findsOut(bearer), ...LIFTING_MOVES],
  on(route, from, inTheWay) {
    const { way } = route;
    const passed = distractions().map((what) => ({ what, by: way.nearest(what) }));
    for (const { what, by } of passed.filter((each) => apart(each.what, way.at(each.by)) <= each.what.from)) {
      for (const elsewhere of ELSEWHERE) {
        const lost = lostTo(way, what, by + FROM_ITS_MIDDLE.front + PAST_IT + elsewhere);
        if (lost.at + STARES.from >= from && isRoomFor(lost, route, inTheWay)) return losing(lost);
      }
    }
    return null;
  },
});

/** Somebody who is lost: on which way, over what, how far along the one in front is then, and where they come to lie, so far to the left of the stretcher's middle, or to the right for less than 0. */
interface Lost {
  readonly way: RoundedWay;
  readonly what: GroundPoint;
  readonly at: number;
  readonly middle: Standing;
  readonly aside: number;
}

/** They fall off on the side away from what the others stare at. */
function lostTo(way: RoundedWay, what: GroundPoint, at: number): Lost {
  const middle = middleAt(way, at);
  const [left, right] = [LIES, -LIES].map((aside) => apart(what, besideOf(middle, { x: aside, out: 0, turn: 0 }))) as [number, number];
  return { way, what, at, middle, aside: left > right ? LIES : -LIES };
}

const lyingPlace = ({ middle, aside }: Lost): Standing => besideOf(middle, { x: aside, out: 0, turn: 0 });

/** Whether there is room for all of it there: they needn't wait in the middle of it, and nothing stands where somebody is to lie and the others to see to them, nor is that on the bridge or before it. */
function isRoomFor(lost: Lost, { waitsAt }: Route, inTheWay: readonly Obstacle[]): boolean {
  const { at, middle, aside } = lost;
  const [begins, ends] = [at + STARES.from - CLEAR_OF_WAITING, at + UNNOTICED + CLEAR_OF_WAITING];
  if (waitsAt !== null && waitsAt > begins && waitsAt < ends) return false;
  const lying = byBearer((bearer) => besideOf(lyingPlace(lost), { x: 0, out: bearer === "front" ? REACHES : -REACHES, turn: 0 }));
  const isOverTheBridge = Math.max(lying.front.z, lying.rear.z) < STREAM.z - BRIDGE.long / 2;
  const lines = [{ from: lying.front, to: lying.rear }, besideWhoLies(middle, aside)];
  return isOverTheBridge && lines.every((line) => inTheWay.every((obstacle) => linesApart(line, obstacle) >= obstacle.clear));
}

function losing(lost: Lost): Mishap {
  const { way, what, at, middle, aside } = lost;
  const riding = (slid: number, loose: number, turned: number): Spilled => ({ slid: slid * Math.sign(aside), loose, turnedOver: turned * Math.sign(aside), aside, sunk: 0, from: middle });
  const tipping = (rider: Spilled): MishapSoFar => ({ tips: { leans: 1, turnedOver: 0, rider }, isLost: rider.loose > 0 });
  const LYING = riding(SLIDES, 1, 0);
  const goingOn = (along: number): MishapSoFar => {
    const gone = along - at;
    const turned = ON_THEIR_SIDE * eased(shareOf(gone, FALLS.leaves - 0.15, FALLS.lands)) * (1 - shareOf(gone, FALLS.lands, FALLS.lies) ** 2);
    const places = { front: way.at(along), rear: way.at(way.behind(along, APART)) };
    return {
      ...tipping(riding(SLIDES * shareOf(gone, FALLS.slides, FALLS.leaves) ** 2, shareOf(gone, FALLS.leaves, FALLS.lands) ** 2, turned)),
      laidOver: byBearer((bearer) => [turnedTo(what, bearer, places[bearer], gone, STARES)]),
    };
  };
  const findingOut = (two: Two): Deed => {
    const together = new Together(two);
    together.next((bearer, stands) => plays(stands, findsOut(bearer), FINDS));
    return { lasts: together.lasts, at: (seconds) => ({ stances: together.at(seconds), held: 1, ...tipping(LYING) }) };
  };
  return {
    begins: at + STARES.from,
    inTheAir: { from: at + FALLS.held, to: at + FALLS.lies },
    lies: lyingPlace(lost),
    beside: besideWhoLies(middle, aside),
    stops: [{ along: at + UNNOTICED, doneBy: findingOut }, { along: at, doneBy: (two) => liftsBack(two, LYING) }],
    asTheyWalk(stop, along) {
      if (stop === 0) return along < at + STARES.from ? {} : goingOn(along);
      return stop === 1 ? tipping(LYING) : {};
    },
  };
}
