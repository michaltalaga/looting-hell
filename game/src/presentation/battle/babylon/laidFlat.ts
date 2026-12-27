import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";

/** A thing is tipped over a little at a time, at first so far, and in the end no more than this, in radians. */
const TIPS = { first: 0.35, last: 0.004 } as const;
/** One side is as flat as another to lie on where the thing's middle is no higher than this over it, in metres. */
const AS_FLAT = 0.03;
/** A thing stands upright whose top is no further than this to the side of its foot, as a share of its length: all are made upright. */
const UPRIGHT = 0.2;
/** The ways it may tip, about the hand that held it. */
const WAYS = [Vector3.Right(), Vector3.Left(), Vector3.Forward(), Vector3.Backward()] as const;
/** The corners furthest out are looked for on so many sides of a thing: it lies on some of them. */
const SIDES = 160;

const furthest = new WeakMap<readonly Vector3[], readonly Vector3[]>();

/**
 * Where a thing lies once the hand that held it has let go: it has fallen over onto the side it was nearest to lying on,
 * under where it was held on level ground, and turned as it was. `corners`: the thing's own; `inHand`: where the hand had it; `hand`: where that was.
 */
export function laidFlat(corners: readonly Vector3[], inHand: Matrix, hand: Vector3): Matrix {
  const aboutHand = inHand.multiply(Matrix.Translation(-hand.x, -hand.y, -hand.z));
  const outside = furthestOut(corners).map((corner) => Vector3.TransformCoordinates(corner, aboutHand));
  const tipped = aboutHand.multiply(tippedOver(outside, Vector3.TransformCoordinates(middleOf(corners), aboutHand)).toRotationMatrix(new Matrix()));
  const fallen = tipped.multiply(Matrix.RotationY(turnedFrom(aboutHand, tipped)));
  const lowest = corners.reduce((low, corner) => Math.min(low, Vector3.TransformCoordinates(corner, fallen).y), Infinity);
  return fallen.multiply(Matrix.Translation(hand.x, -lowest, hand.z));
}

/** How far a thing that tipped over has to be turned back to point the way it did, in radians; it may point any way that stood upright. */
function turnedFrom(before: Matrix, after: Matrix): number {
  const [pointed, points] = [before, after].map((place) => Vector3.TransformNormal(Vector3.Up(), place)) as [Vector3, Vector3];
  if (Math.min(Math.hypot(pointed.x, pointed.z), Math.hypot(points.x, points.z)) < UPRIGHT) return 0;
  return Math.atan2(pointed.x, pointed.z) - Math.atan2(points.x, points.z);
}

/** How a thing has been turned, and how high up its middle is then. */
interface Tipped {
  readonly turn: Quaternion;
  readonly high: number;
}

/** A thing may come to rest on an end or an edge, such as a crossbow on its bow: of all it can come to rest on from here, it lies on the flattest, or the first that is hardly less flat. */
function tippedOver(outside: readonly Vector3[], middle: Vector3): Quaternion {
  const rests = [Quaternion.Identity(), ...WAYS.map((way) => Quaternion.RotationAxis(way, Math.PI / 2))].map((from) => atRest(outside, middle, from));
  const flattest = Math.min(...rests.map(({ high }) => high));
  return (rests.find(({ high }) => high < flattest + AS_FLAT) as Tipped).turn;
}

/** Tips a thing over whichever way brings its middle nearer to the ground, until no way does. */
function atRest(outside: readonly Vector3[], middle: Vector3, from: Quaternion): Tipped {
  const highOf = (turn: Matrix) => Vector3.TransformNormal(middle, turn).y - lowestOf(outside, turn);
  let lies: Tipped = { turn: from, high: highOf(from.toRotationMatrix(new Matrix())) };
  for (let far = TIPS.first; far > TIPS.last;) {
    const tried = WAYS.map((way) => {
      const turn = Quaternion.RotationAxis(way, far).multiply(lies.turn);
      return { turn, high: highOf(turn.toRotationMatrix(new Matrix())) };
    });
    const lowest = tried.reduce((one, other) => (other.high < one.high ? other : one));
    if (lowest.high < lies.high) lies = lowest;
    else far /= 2;
  }
  return lies;
}

const lowestOf = (points: readonly Vector3[], turn: Matrix): number => points.reduce((lowest, point) => Math.min(lowest, Vector3.TransformNormal(point, turn).y), Infinity);

/** Where all of a thing's corners are taken together, as heavy as each other. */
const middleOf = (corners: readonly Vector3[]): Vector3 => corners.reduce((sum, corner) => sum.addInPlace(corner), Vector3.Zero()).scaleInPlace(1 / Math.max(1, corners.length));

function furthestOut(corners: readonly Vector3[]): readonly Vector3[] {
  const known = furthest.get(corners);
  if (known) return known;
  const found = [...new Set(LOOKS.map((look) => corners.reduce((out, corner) => (Vector3.Dot(corner, look) > Vector3.Dot(out, look) ? corner : out), corners[0] ?? Vector3.Zero())))];
  furthest.set(corners, found);
  return found;
}

/** Ways to look from, evenly all round: each turned from the last by the golden section, from the top down. */
const LOOKS: readonly Vector3[] = Array.from({ length: SIDES }, (_, index) => {
  const up = 1 - (2 * (index + 0.5)) / SIDES;
  const round = index * Math.PI * (3 - Math.sqrt(5));
  const out = Math.sqrt(1 - up * up);
  return new Vector3(out * Math.cos(round), up, out * Math.sin(round));
});
