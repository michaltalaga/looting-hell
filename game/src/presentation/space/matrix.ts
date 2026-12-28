import { Quaternion } from "./quaternion";
import type { Spot } from "./vector3";
import { Vector3 } from "./vector3";

/** Sixteen numbers, as every engine takes them: the ways right, up and ahead, and the place, four numbers each. */
export type Sixteen = ArrayLike<number>;

/** Where something is in a scene, how it is turned and how large it is. Whatever engine draws the scene has such places of its own, which pass for these. */
export interface Place {
  readonly m: Sixteen;
}

/** Such a place, to reckon with. None ever changes: whatever is worked out is another one. */
export class Matrix implements Place {
  readonly m: Sixteen;

  constructor(m: Sixteen = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) {
    this.m = m;
  }

  /** The same place, given by whatever engine draws the scene. */
  static of(this: void, { m }: Place): Matrix {
    return new Matrix(m);
  }

  /** At the middle of the scene, neither turned nor larger or smaller. */
  static Identity(): Matrix {
    return new Matrix();
  }

  static Translation(x: number, y: number, z: number): Matrix {
    return new Matrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  }

  static Scaling(x: number, y: number, z: number): Matrix {
    return new Matrix([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  }

  /** Turned round where it stands, in radians. */
  static RotationY(angle: number): Matrix {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    return new Matrix([cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0, 0, 0, 0, 1]);
  }

  static Turned(turn: Quaternion): Matrix {
    return Matrix.Compose(Vector3.One(), turn, Vector3.Zero());
  }

  /** Its right, its top and its front going these ways, however long they are. */
  static FromAxes(right: Spot, up: Spot, ahead: Spot): Matrix {
    return new Matrix([right.x, right.y, right.z, 0, up.x, up.y, up.z, 0, ahead.x, ahead.y, ahead.z, 0, 0, 0, 0, 1]);
  }

  /** The place whose sixteen numbers begin here in a list of them. */
  static FromArray(numbers: ArrayLike<number>, at = 0): Matrix {
    return new Matrix(Array.from({ length: 16 }, (_, index) => numbers[at + index] as number));
  }

  static RotationYawPitchRoll(yaw: number, pitch: number, roll: number): Matrix {
    return Matrix.Turned(Quaternion.RotationYawPitchRoll(yaw, pitch, roll));
  }

  static RotationAxis(axis: Spot, angle: number): Matrix {
    return Matrix.Turned(Quaternion.RotationAxis(axis, angle));
  }

  /** So large, turned so, and there. */
  static Compose(size: Spot, { x, y, z, w }: Quaternion, at: Spot): Matrix {
    return new Matrix([
      (1 - 2 * (y * y + z * z)) * size.x,
      2 * (x * y + w * z) * size.x,
      2 * (x * z - w * y) * size.x,
      0,
      2 * (x * y - w * z) * size.y,
      (1 - 2 * (x * x + z * z)) * size.y,
      2 * (y * z + w * x) * size.y,
      0,
      2 * (x * z + w * y) * size.z,
      2 * (y * z - w * x) * size.z,
      (1 - 2 * (x * x + y * y)) * size.z,
      0,
      at.x,
      at.y,
      at.z,
      1,
    ]);
  }

  /** This share of the way from one place to another, turning and growing as it goes. */
  static DecomposeLerp(one: Place, other: Place, share: number): Matrix {
    const [from, to] = [partsOf(one), partsOf(other)];
    return Matrix.Compose(Vector3.Lerp(from.size, to.size, share), Quaternion.Slerp(from.turn, to.turn, share), Vector3.Lerp(from.at, to.at, share));
  }

  /** Into the picture of somebody whose eye is there and who looks at this. */
  static LookAtLH(eye: Spot, target: Spot, up: Spot): Matrix {
    const ahead = Vector3.of(target).subtract(eye).normalize();
    const right = Vector3.Cross(up, ahead).normalize();
    const over = Vector3.Cross(ahead, right).normalize();
    return new Matrix([right.x, over.x, ahead.x, 0, right.y, over.y, ahead.y, 0, right.z, over.z, ahead.z, 0, -Vector3.Dot(right, eye), -Vector3.Dot(over, eye), -Vector3.Dot(ahead, eye), 1]);
  }

  /** As far things look smaller, in a picture that opens so high, in radians, and is so many times as wide as high: what lies between near and far is from -1 to 1 deep. */
  static PerspectiveFovLH(opening: number, aspect: number, near: number, far: number): Matrix {
    const high = 1 / Math.tan(opening / 2);
    return new Matrix([high / aspect, 0, 0, 0, 0, high, 0, 0, 0, 0, (far + near) / (far - near), 1, 0, 0, (-2 * far * near) / (far - near), 0]);
  }

  /** What was first placed so and then moved with this. */
  multiply({ m: b }: Place): Matrix {
    const a = this.m as readonly number[];
    const at = (row: number, column: number) => a[row]! * b[column]! + a[row + 1]! * b[4 + column]! + a[row + 2]! * b[8 + column]! + a[row + 3]! * b[12 + column]!;
    return new Matrix([at(0, 0), at(0, 1), at(0, 2), at(0, 3), at(4, 0), at(4, 1), at(4, 2), at(4, 3), at(8, 0), at(8, 1), at(8, 2), at(8, 3), at(12, 0), at(12, 1), at(12, 2), at(12, 3)]);
  }

  /** What undoes this. */
  static Invert({ m }: Place): Matrix {
    const at = (row: number, column: number) => m[row * 4 + column] as number;
    // Each pair of rows' small squares, by the two columns they are of.
    const square = (row: number, one: number, other: number) => at(row, one) * at(row + 1, other) - at(row, other) * at(row + 1, one);
    const squares = (row: number): Six => [square(row, 0, 1), square(row, 0, 2), square(row, 0, 3), square(row, 1, 2), square(row, 1, 3), square(row, 2, 3)];
    const [a, b] = [squares(0), squares(2)];
    const whole = a[0] * b[5] - a[1] * b[4] + a[2] * b[3] + a[3] * b[2] - a[4] * b[1] + a[5] * b[0];
    if (whole === 0) return new Matrix(m);
    const by = (row: number, [p, q, r]: readonly [number, number, number], [i, j, k]: readonly [number, number, number]) => at(row, i) * p - at(row, j) * q + at(row, k) * r;
    return new Matrix([
      by(1, [b[5], b[4], b[3]], [1, 2, 3]),
      -by(0, [b[5], b[4], b[3]], [1, 2, 3]),
      by(3, [a[5], a[4], a[3]], [1, 2, 3]),
      -by(2, [a[5], a[4], a[3]], [1, 2, 3]),
      -by(1, [b[5], b[2], b[1]], [0, 2, 3]),
      by(0, [b[5], b[2], b[1]], [0, 2, 3]),
      -by(3, [a[5], a[2], a[1]], [0, 2, 3]),
      by(2, [a[5], a[2], a[1]], [0, 2, 3]),
      by(1, [b[4], b[2], b[0]], [0, 1, 3]),
      -by(0, [b[4], b[2], b[0]], [0, 1, 3]),
      by(3, [a[4], a[2], a[0]], [0, 1, 3]),
      -by(2, [a[4], a[2], a[0]], [0, 1, 3]),
      -by(1, [b[3], b[1], b[0]], [0, 1, 2]),
      by(0, [b[3], b[1], b[0]], [0, 1, 2]),
      -by(3, [a[3], a[1], a[0]], [0, 1, 2]),
      by(2, [a[3], a[1], a[0]], [0, 1, 2]),
    ].map((part) => part / whole));
  }

  /** Writes its sixteen numbers into a list of many, from here on. */
  copyToArray(numbers: number[] | Float32Array, at: number): void {
    for (let index = 0; index < 16; index += 1) numbers[at + index] = this.m[index] as number;
  }

  /** Where it is. */
  getTranslation(): Vector3 {
    return Vector3.FromArray(this.m, 12);
  }
}

type Six = readonly [number, number, number, number, number, number];

/** Where a spot of something placed so is in the scene, or in the picture where that is what it leads to. */
export function spotIn({ x, y, z }: Spot, { m }: Place): Vector3 {
  const n = m as readonly number[];
  const axis = (at: number) => x * (n[at] as number) + y * (n[at + 4] as number) + z * (n[at + 8] as number) + (n[at + 12] as number);
  const deep = 1 / axis(3);
  return new Vector3(axis(0) * deep, axis(1) * deep, axis(2) * deep);
}

/** The same for many spots at once, three numbers each. */
export function spotsIn(spots: ArrayLike<number>, { m }: Place): Float32Array {
  const n = m as readonly number[];
  const there = new Float32Array(spots.length);
  for (let at = 0; at + 2 < spots.length; at += 3) {
    const [x, y, z] = [spots[at]!, spots[at + 1]!, spots[at + 2]!];
    const deep = 1 / (x * n[3]! + y * n[7]! + z * n[11]! + n[15]!);
    there[at] = (x * n[0]! + y * n[4]! + z * n[8]! + n[12]!) * deep;
    there[at + 1] = (x * n[1]! + y * n[5]! + z * n[9]! + n[13]!) * deep;
    there[at + 2] = (x * n[2]! + y * n[6]! + z * n[10]! + n[14]!) * deep;
  }
  return there;
}

/** Which way something looks that looked this way before it was placed so. */
export function wayIn({ x, y, z }: Spot, { m }: Place): Vector3 {
  const axis = (at: number) => x * (m[at] as number) + y * (m[at + 4] as number) + z * (m[at + 8] as number);
  return new Vector3(axis(0), axis(1), axis(2));
}

/** How large something placed so is, how it is turned and where it is. One that is mirrored counts as upside down. */
function partsOf({ m }: Place): { readonly size: Vector3; readonly turn: Quaternion; readonly at: Vector3 } {
  const [right, up, ahead, at] = [0, 4, 8, 12].map((from) => Vector3.FromArray(m, from)) as [Vector3, Vector3, Vector3, Vector3];
  const isMirrored = Vector3.Dot(Vector3.Cross(right, up), ahead) <= 0;
  const size = new Vector3(right.length(), up.length() * (isMirrored ? -1 : 1), ahead.length());
  if (size.x === 0 || size.y === 0 || size.z === 0) return { size, turn: Quaternion.Identity(), at };
  return { size, turn: Quaternion.RotationQuaternionFromAxis(right, isMirrored ? up.scale(-1) : up, ahead), at };
}
