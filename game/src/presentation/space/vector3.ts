/** A spot in a scene, or a way in it, in metres: to the right, up, and away from the viewer who comes in. Whatever engine draws the scene has such spots of its own, which pass for these. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Such a spot, to reckon with. None ever changes: whatever is worked out is another one. */
export class Vector3 implements Spot {
  readonly x: number;
  readonly y: number;
  readonly z: number;

  constructor(x = 0, y = 0, z = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
  }

  static of(this: void, { x, y, z }: Spot): Vector3 {
    return new Vector3(x, y, z);
  }

  static Zero(): Vector3 {
    return new Vector3();
  }

  static One(): Vector3 {
    return new Vector3(1, 1, 1);
  }

  static Up(): Vector3 {
    return new Vector3(0, 1, 0);
  }

  static Right(): Vector3 {
    return new Vector3(1, 0, 0);
  }

  static Forward(): Vector3 {
    return new Vector3(0, 0, 1);
  }

  static Left(): Vector3 {
    return new Vector3(-1, 0, 0);
  }

  static Backward(): Vector3 {
    return new Vector3(0, 0, -1);
  }

  /** The spot whose three numbers begin here in a list of them. */
  static FromArray(numbers: ArrayLike<number>, at = 0): Vector3 {
    return new Vector3(numbers[at], numbers[at + 1], numbers[at + 2]);
  }

  static Dot(one: Spot, other: Spot): number {
    return one.x * other.x + one.y * other.y + one.z * other.z;
  }

  static Cross(one: Spot, other: Spot): Vector3 {
    return new Vector3(one.y * other.z - one.z * other.y, one.z * other.x - one.x * other.z, one.x * other.y - one.y * other.x);
  }

  static Distance(one: Spot, other: Spot): number {
    return Math.sqrt(Vector3.DistanceSquared(one, other));
  }

  static DistanceSquared(one: Spot, other: Spot): number {
    return (one.x - other.x) ** 2 + (one.y - other.y) ** 2 + (one.z - other.z) ** 2;
  }

  /** This share of the way from one to the other. */
  static Lerp(one: Spot, other: Spot, share: number): Vector3 {
    return new Vector3(one.x + (other.x - one.x) * share, one.y + (other.y - one.y) * share, one.z + (other.z - one.z) * share);
  }

  static Center(one: Spot, other: Spot): Vector3 {
    return Vector3.Lerp(one, other, 0.5);
  }

  /** The middle of many spots, each as heavy as the others; nowhere, which is the middle of the scene, of none. */
  static Middle(spots: readonly Spot[]): Vector3 {
    let [x, y, z] = [0, 0, 0];
    for (const spot of spots) [x, y, z] = [x + spot.x, y + spot.y, z + spot.z];
    return new Vector3(x, y, z).scale(1 / Math.max(1, spots.length));
  }

  /** The lowest of both along each axis, and the highest. */
  static Minimize(one: Spot, other: Spot): Vector3 {
    return new Vector3(Math.min(one.x, other.x), Math.min(one.y, other.y), Math.min(one.z, other.z));
  }

  static Maximize(one: Spot, other: Spot): Vector3 {
    return new Vector3(Math.max(one.x, other.x), Math.max(one.y, other.y), Math.max(one.z, other.z));
  }

  add({ x, y, z }: Spot): Vector3 {
    return new Vector3(this.x + x, this.y + y, this.z + z);
  }

  subtract({ x, y, z }: Spot): Vector3 {
    return new Vector3(this.x - x, this.y - y, this.z - z);
  }

  scale(times: number): Vector3 {
    return new Vector3(this.x * times, this.y * times, this.z * times);
  }

  length(): number {
    return Math.sqrt(this.lengthSquared());
  }

  lengthSquared(): number {
    return Vector3.Dot(this, this);
  }

  /** The same way, a metre long; nowhere for one that goes nowhere. */
  normalize(): Vector3 {
    const long = this.length();
    return long === 0 ? this : this.scale(1 / long);
  }

  asArray(): [number, number, number] {
    return [this.x, this.y, this.z];
  }
}
