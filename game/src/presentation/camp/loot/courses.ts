import { eased, within } from "../../../domain/shares";
import { laidFlat } from "../../figures/laidFlat";
import { looseIn } from "../../figures/looseThing";
import { Matrix, spotIn } from "../../space/matrix";
import { Quaternion } from "../../space/quaternion";
import { Vector3 } from "../../space/vector3";
import type { Lying, Rest } from "./heaped";
import { FALLS, hop } from "./falling";
import type { Course } from "./looseThings";

/** A thing out of a pocket or a pack is seen in the hand for so long before it is let go of, in seconds. */
const IN_HAND = 0.42;
/** A thing thrown down flies for so long, in seconds, and this high over the straight way there, in metres. */
export const LANDS = 0.42;
const ARCH = 0.22;
/** What is sold rises from where it lies and shrinks to nothing: for how long, in seconds, how high, in metres, and how far round it turns, in radians. */
export const SOLD = { lasts: 0.45, rises: 0.4, turns: 2.4 } as const;
/** A thing as it is made, upright and with its front to the viewer. */
const AS_MADE = looseIn(Vector3.Zero(), Quaternion.Identity());

/** Where something is that somebody has in a hand or in their arms; null while they aren't drawn. */
type Held = () => Matrix | null;

/** A thing on the ground, as it comes to lie by itself: where that is with its middle over the spot asked for, and how much room it takes. */
export interface Laid extends Lying {
  readonly place: Matrix;
}

/** Lays a thing down flat, by its corners as it is made. */
export function lyingFlat(corners: readonly Vector3[]): Laid {
  const place = laidFlat(corners, AS_MADE, Vector3.Zero());
  const { low, high } = extentOf(corners.map((corner) => spotIn(corner, place)));
  return { place: place.multiply(Matrix.Translation(-(low.x + high.x) / 2, 0, -(low.z + high.z) / 2)), wide: high.x - low.x, deep: high.z - low.z, high: high.y - low.y };
}

/** Sets a thing down as it stands, by its corners as it is made. */
export function standingThere(corners: readonly Vector3[]): Laid {
  const { low, high } = extentOf(corners.map((corner) => spotIn(corner, AS_MADE)));
  return { place: AS_MADE.multiply(Matrix.Translation(-(low.x + high.x) / 2, -low.y, -(low.z + high.z) / 2)), wide: high.x - low.x, deep: high.z - low.z, high: high.y - low.y, stands: true };
}

/** Where such a thing is once it lies on a heap there. */
export const heapedAt = ({ place }: Laid, { x, z, high, turn }: Rest, foot: Vector3): Matrix => place.multiply(Matrix.RotationY(turn)).multiply(Matrix.Translation(foot.x + x, foot.y + high, foot.z + z));

/** Goes from somebody's hand to the ground, or from both their arms, where it is drawn with them until they let go; and lies there. */
export function toTheGround(at: number, held: Held, isInHand: boolean, lies: Matrix): Course {
  const letGo = letGoOf(at, held, lies);
  return (now) => {
    const gone = now - at;
    const from = letGo(now);
    if (gone < (isInHand ? -IN_HAND : 0)) return null;
    if (gone < 0) return from;
    const share = within(gone / LANDS);
    const over = ARCH * 4 * share * (1 - share) + hop(gone - LANDS) / 2;
    return share < 1 ? raised(Matrix.DecomposeLerp(from, lies, share), over) : raised(lies, over);
  };
}

/** Goes from somebody's hand into another's, who stands before them, and is put away there. */
export function intoHand(at: number, held: Held, to: () => Vector3 | null): Course {
  const letGo = letGoOf(at, held, AS_MADE);
  return (now) => {
    const gone = now - at;
    const from = letGo(now);
    if (gone < -IN_HAND || gone >= FALLS) return null;
    const hand = to();
    if (gone < 0 || !hand) return from;
    const share = gone / FALLS;
    const start = from.getTranslation();
    const { x, y, z } = Vector3.Lerp(start, hand, share);
    return from.multiply(Matrix.Translation(x - start.x, y - start.y + ARCH * 4 * share * (1 - share), z - start.z));
  };
}

/** Whatever it did until then, it is sold: it rises from where it lies, and is gone. */
export function untilSold(course: Course, at: number, middle: Vector3): Course {
  return (now) => {
    const share = (now - at) / SOLD.lasts;
    const place = share < 1 ? course(now) : null;
    if (!place || share <= 0) return place;
    const large = 1 - eased(share);
    const over = middle.add(new Vector3(0, SOLD.rises * eased(share), 0));
    return place.multiply(Matrix.Translation(-middle.x, -middle.y, -middle.z)).multiply(Matrix.Scaling(large, large, large)).multiply(Matrix.RotationY(SOLD.turns * share)).multiply(Matrix.Translation(over.x, over.y, over.z));
  };
}

/** Goes from one's arms into another's, who stands before them, and is theirs from then on. */
export function handedOver(at: number, takes: number, from: Held, to: Held): Course {
  return (now) => {
    if (now < at || now >= at + takes) return null;
    const [given, received] = [from(), to()];
    return given && received ? Matrix.DecomposeLerp(given, received, eased((now - at) / takes)) : (received ?? given);
  };
}

/** Where something was when it was let go of, for good: asked for as long as it is held. */
function letGoOf(at: number, held: Held, otherwise: Matrix): (now: number) => Matrix {
  let last: Matrix | null = null;
  return (now) => {
    if (now < at || !last) last = held() ?? last;
    return last ?? otherwise;
  };
}

const raised = (place: Matrix, by: number): Matrix => (by === 0 ? place : place.multiply(Matrix.Translation(0, by, 0)));

/** The lowest and the highest of these points on each axis. */
function extentOf(points: readonly Vector3[]): { readonly low: Vector3; readonly high: Vector3 } {
  if (points.length === 0) return { low: Vector3.Zero(), high: Vector3.Zero() };
  const ends = points.reduce(({ low, high }, point) => ({ low: Vector3.Minimize(low, point), high: Vector3.Maximize(high, point) }), { low: points[0] as Vector3, high: points[0] as Vector3 });
  return ends;
}
