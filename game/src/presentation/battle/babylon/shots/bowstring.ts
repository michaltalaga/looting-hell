import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";
import type { ModelPiece } from "../modelPieces";
import { BowLimb } from "./bowLimb";

/** A move that has nothing to shoot puts it far under the ground: it is there only while it is higher than this, in metres. */
export const PUT_AWAY = -1;
/** The meshes of a bow or a crossbow that move: on each side a limb, which bends from its root on, and the half of the string tied to its tip. Each has its middle there, and is a mesh for each of its colours. */
const LIMB = "limb-";
const STRING = "string-";
/** The string's far end is what of its mesh is this near to as far as it gets from the tip, in metres. */
const END = 0.01;
/** What lies on the string is this near to its middle along it, to its plane, and no further before it, in metres. */
const NOCKED = 0.1;
const BESIDE = 0.04;
const BEFORE = 0.03;

/** One side's meshes, by their numbers in the model, with where the string is tied to the limb. */
interface Side {
  readonly meshes: readonly number[];
  readonly string: readonly number[];
  readonly root: Vector3;
  readonly tip: Vector3;
}

/** A side with its limb as it can bend. */
type BendingSide = Side & { readonly limb: BowLimb };

/** How a mesh of a bow is while the string is pulled: its place in the model, and how far it is bent, which only limbs are. */
export interface Pulled {
  readonly place: Matrix;
  readonly bend: number;
}

/** The string and the limbs of a bow or a crossbow, told from its model alone, and how they are while the string is pulled. */
export class Bowstring {
  private readonly atRest: readonly Pulled[];
  private readonly sides: readonly BendingSide[];
  /** The middle of the string at rest, and which way it runs, is pulled and lies flat. */
  private readonly middle: Vector3;
  private readonly along: Vector3;
  private readonly back: Vector3;
  private readonly flat: Vector3;

  private constructor(meshes: readonly ModelPiece[], [upper, lower]: readonly [Side, Side]) {
    this.atRest = meshes.map(({ local }) => ({ place: local, bend: 0 }));
    this.middle = farEnd(upper.string.flatMap((index) => meshes[index]?.corners ?? []), upper.tip);
    this.along = upper.tip.subtract(lower.tip).normalize();
    this.back = across(this.middle.subtract(Vector3.Center(upper.root, lower.root)), this.along).normalize();
    this.flat = Vector3.Cross(this.back, this.along);
    this.sides = [upper, lower].map((side) => ({ ...side, limb: new BowLimb(side.root, side.tip, this.back) }));
  }

  /** The string of a weapon; null for one that has none. */
  static of(meshes: readonly ModelPiece[]): Bowstring | null {
    const side = (name: string): Side | null => {
      const [limb, string] = [LIMB, STRING].map((part) => [...meshes.keys()].filter((index) => meshes[index]?.name === part + name)) as [number[], number[]];
      const [bends, tied] = [meshes[limb[0] ?? -1], meshes[string[0] ?? -1]];
      return bends && tied ? { meshes: limb, string, root: bends.local.getTranslation(), tip: tied.local.getTranslation() } : null;
    };
    const [upper, lower] = [side("upper"), side("lower")];
    return upper && lower ? new Bowstring(meshes, [upper, lower]) : null;
  }

  /** Its limbs, each with the numbers of its meshes in the model. */
  get limbs(): readonly Pick<BendingSide, "limb" | "meshes">[] {
    return this.sides;
  }

  /**
   * How each mesh is while the string is pulled to the tail of what is about to be shot: the limbs bend by as much as the
   * string, which never grows longer, asks for. All are as made where nothing lies on the string.
   */
  pulledTo(tail: Vector3 | null): readonly Pulled[] {
    const off = tail?.subtract(this.middle);
    if (!tail || !off || !this.reaches(off)) return this.atRest;
    const pulled = [...this.atRest];
    const nocked = this.middle.add(this.along.scale(Vector3.Dot(off, this.along)));
    for (const { limb, meshes, string, tip } of this.sides) {
      const bend = limb.bentTo(tail, Vector3.Distance(tip, nocked));
      const bent = limb.tipIn(bend);
      const goes = moved(tip, bent, this.middle.subtract(tip), tail.subtract(bent));
      for (const index of meshes) pulled[index] = { ...(pulled[index] as Pulled), bend };
      for (const index of string) pulled[index] = { place: (pulled[index] as Pulled).place.multiply(goes), bend: 0 };
    }
    return pulled;
  }

  private reaches(off: Vector3): boolean {
    return Vector3.Dot(off, this.back) > -BEFORE && Math.abs(Vector3.Dot(off, this.along)) < NOCKED && Math.abs(Vector3.Dot(off, this.flat)) < BESIDE;
  }
}

/** Takes what is at one place to another, with what went one way from it going the other way instead, and as far. */
function moved(from: Vector3, to: Vector3, went: Vector3, goes: Vector3): Matrix {
  const [times, turn] = [goes.length() / went.length(), Quaternion.FromUnitVectorsToRef(went.normalizeToNew(), goes.normalizeToNew(), new Quaternion())];
  return Matrix.Translation(-from.x, -from.y, -from.z).multiply(Matrix.Compose(new Vector3(times, times, times), turn, to));
}

/** The part of a way that is square to another, which is 1 long. */
function across(way: Vector3, other: Vector3): Vector3 {
  return way.subtract(other.scale(Vector3.Dot(way, other)));
}

/** The middle of the corners furthest from a place. */
function farEnd(corners: readonly Vector3[], from: Vector3): Vector3 {
  const far = corners.map((corner) => Vector3.Distance(corner, from));
  const furthest = Math.max(...far);
  const end = corners.filter((_, index) => (far[index] as number) > furthest - END);
  return end.reduce((sum, corner) => sum.addInPlace(corner), Vector3.Zero()).scaleInPlace(1 / Math.max(1, end.length));
}
