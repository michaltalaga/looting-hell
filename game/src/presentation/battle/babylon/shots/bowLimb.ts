import { Matrix } from "../../../space/matrix";
import { Vector3 } from "../../../space/vector3";

/** How far round a limb may be bent at its tip, in radians, and in how many steps it gets there: each moves the tip by less than a third of a centimetre. */
const ROUNDEST = Math.PI / 3;
export const BENDS = 120;
/** A limb bends at so many joints, evenly along it, its first at its root and its last at its tip. */
export const JOINTS = 9;
/** A string this little too short for a bend is long enough, in metres. */
const SLACK = 1e-4;

/** One limb of a bow, which bends evenly along its whole length, from its root, where it is held, to its tip, where the string is tied. */
export class BowLimb {
  private readonly root: Vector3;
  private readonly long: number;
  /** The way it goes, the way it bends, and what it bends about. */
  private readonly along: Vector3;
  private readonly back: Vector3;
  private readonly axis: Vector3;
  /** Where its tip is in each bend. */
  private readonly tips: readonly Vector3[];

  constructor(root: Vector3, tip: Vector3, back: Vector3) {
    this.root = root;
    this.long = Vector3.Distance(root, tip);
    this.along = tip.subtract(root).normalize();
    this.back = back.subtract(this.along.scale(Vector3.Dot(back, this.along))).normalize();
    this.axis = Vector3.Cross(this.along, this.back);
    this.tips = Array.from({ length: BENDS + 1 }, (_, bend) => this.placeIn(bend, 1));
  }

  /** The least bend, of 0 to `BENDS`, that brings its tip this near to a place; the most there is for one it can't get to. */
  bentTo(place: Vector3, near: number): number {
    const enough = this.tips.findIndex((tip) => Vector3.Distance(tip, place) <= near + SLACK);
    return enough < 0 ? BENDS : enough;
  }

  tipIn(bend: number): Vector3 {
    return this.tips[bend] as Vector3;
  }

  /** How each of its joints moves what is there, in a bend. */
  jointsIn(bend: number): readonly Matrix[] {
    return Array.from({ length: JOINTS }, (_, joint) => {
      const share = joint / (JOINTS - 1);
      const [was, is] = [this.placeIn(0, share), this.placeIn(bend, share)];
      return Matrix.Translation(-was.x, -was.y, -was.z).multiply(Matrix.RotationAxis(this.axis, roundIn(bend) * share)).multiply(Matrix.Translation(is.x, is.y, is.z));
    });
  }

  /** How far along it a corner is, counted in joints: between two, it goes with both. */
  jointAt(corner: Vector3): number {
    return Math.min(1, Math.max(0, Vector3.Dot(corner.subtract(this.root), this.along) / this.long)) * (JOINTS - 1);
  }

  /** Where the place this share of the way along it is: on a part of a circle. */
  private placeIn(bend: number, share: number): Vector3 {
    const round = roundIn(bend) * share;
    const gone = this.long * share;
    if (round === 0) return this.root.add(this.along.scale(gone));
    return this.root.add(this.along.scale((gone * Math.sin(round)) / round)).add(this.back.scale((gone * (1 - Math.cos(round))) / round));
  }
}

const roundIn = (bend: number): number => (bend / BENDS) * ROUNDEST;
