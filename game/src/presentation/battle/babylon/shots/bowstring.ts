import { Matrix, Quaternion, Vector3 } from "@babylonjs/core";

/** The meshes of a bow or a crossbow that move: on each side a limb, which bends about its root, and the half of the string tied to its tip. Each has its middle there. */
const LIMB = "limb-";
const STRING = "string-";
/** The string's far end is what of its mesh is this near to as far as it gets from the tip, in metres. */
const END = 0.01;
/** What lies on the string is this near to its middle along it, to its plane, and no further before it, in metres. */
const NOCKED = 0.1;
const BESIDE = 0.04;
const BEFORE = 0.03;

/** A mesh of a weapon's model as made: its name, its place in the model, and its corners there. */
export interface WeaponMesh {
  readonly name: string;
  readonly local: Matrix;
  readonly corners: readonly Vector3[];
}

/** One side's meshes, by their number in the model, with where the limb bends and where the string is tied to it. */
interface Side {
  readonly limb: number;
  readonly string: number;
  readonly root: Vector3;
  readonly tip: Vector3;
}

/** The string and the limbs of a bow or a crossbow, told from its model alone, and how they lie while the string is pulled. */
export class Bowstring {
  private readonly places: readonly Matrix[];
  private readonly sides: readonly [Side, Side];
  /** The middle of the string at rest, and which way it runs, is pulled and lies flat. */
  private readonly middle: Vector3;
  private readonly along: Vector3;
  private readonly back: Vector3;
  private readonly flat: Vector3;

  private constructor(meshes: readonly WeaponMesh[], sides: readonly [Side, Side]) {
    const [upper, lower] = sides;
    this.places = meshes.map(({ local }) => local);
    this.sides = sides;
    this.middle = farEnd(meshes[upper.string]?.corners ?? [], upper.tip);
    this.along = upper.tip.subtract(lower.tip).normalize();
    this.back = across(this.middle.subtract(Vector3.Center(upper.root, lower.root)), this.along).normalize();
    this.flat = Vector3.Cross(this.back, this.along);
  }

  /** The string of a weapon; null for one that has none. */
  static of(meshes: readonly WeaponMesh[]): Bowstring | null {
    const side = (name: string): Side | null => {
      const [limb, string] = [LIMB, STRING].map((part) => meshes.findIndex((mesh) => mesh.name === part + name)) as [number, number];
      const [bends, tied] = [meshes[limb], meshes[string]];
      return bends && tied ? { limb, string, root: bends.local.getTranslation(), tip: tied.local.getTranslation() } : null;
    };
    const [upper, lower] = [side("upper"), side("lower")];
    return upper && lower ? new Bowstring(meshes, [upper, lower]) : null;
  }

  /**
   * Each mesh's place in the model while the string is pulled to the tail of what is about to be shot: the limbs bend by as
   * much as the string, which never grows longer, asks for. All are as made where nothing lies on the string.
   */
  pulledTo(tail: Vector3 | null): readonly Matrix[] {
    const places = [...this.places];
    const off = tail?.subtract(this.middle);
    if (!tail || !off || !this.reaches(off)) return places;
    const nocked = this.middle.add(this.along.scale(Vector3.Dot(off, this.along)));
    for (const { limb, string, root, tip } of this.sides) {
      const long = Vector3.Distance(tip, nocked);
      const bent = root.add(bentTo(tip.subtract(root), tail.subtract(root), long));
      const stretched = long / Vector3.Distance(tip, this.middle);
      places[limb] = (places[limb] as Matrix).multiply(moved(root, root, tip.subtract(root), bent.subtract(root), 1));
      places[string] = (places[string] as Matrix).multiply(moved(tip, bent, this.middle.subtract(tip), tail.subtract(bent), stretched));
    }
    return places;
  }

  private reaches(off: Vector3): boolean {
    return Vector3.Dot(off, this.back) > -BEFORE && Math.abs(Vector3.Dot(off, this.along)) < NOCKED && Math.abs(Vector3.Dot(off, this.flat)) < BESIDE;
  }
}

/** Where a limb's tip gets to, from its root, for the string to be this long from there to the tail: on the side where it was. */
function bentTo(tip: Vector3, tail: Vector3, string: number): Vector3 {
  const [long, far] = [tip.length(), tail.length()];
  const share = Math.min(1, Math.max(-1, (long ** 2 + far ** 2 - string ** 2) / (2 * long * far)));
  const toward = tail.scale(1 / far);
  return toward.scale(share * long).add(across(tip, toward).normalize().scale(Math.sqrt(1 - share ** 2) * long));
}

/** Takes what is at one place to another, turned from one way to another and grown so many times. */
function moved(from: Vector3, to: Vector3, way: Vector3, turned: Vector3, times: number): Matrix {
  const turn = Quaternion.FromUnitVectorsToRef(way.normalizeToNew(), turned.normalizeToNew(), new Quaternion());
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
