import type { Spot } from "./vector3";
import { Vector3 } from "./vector3";

/** Two ways this near to opposite have no one way to turn from the one to the other. */
const OPPOSITE = 0.001;
/** Two turns so alike are mixed straight, as nothing can be divided by the angle between them. */
const ALIKE = 0.999999;

/** How something is turned in a scene, by four numbers a computer mixes well. */
export class Quaternion {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;

  constructor(x = 0, y = 0, z = 0, w = 1) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.w = w;
  }

  /** Not turned at all. */
  static Identity(): Quaternion {
    return new Quaternion();
  }

  /** Turned about an axis by so much, in radians. */
  static RotationAxis(axis: Spot, angle: number): Quaternion {
    const { x, y, z } = Vector3.of(axis).normalize().scale(Math.sin(angle / 2));
    return new Quaternion(x, y, z, Math.cos(angle / 2));
  }

  /** Rolled about the way it goes, then tipped, then turned round, in radians. */
  static RotationYawPitchRoll(yaw: number, pitch: number, roll: number): Quaternion {
    const [sinYaw, cosYaw, sinPitch, cosPitch, sinRoll, cosRoll] = [yaw, pitch, roll].flatMap((angle) => [Math.sin(angle / 2), Math.cos(angle / 2)]) as [number, number, number, number, number, number];
    return new Quaternion(
      cosYaw * sinPitch * cosRoll + sinYaw * cosPitch * sinRoll,
      sinYaw * cosPitch * cosRoll - cosYaw * sinPitch * sinRoll,
      cosYaw * cosPitch * sinRoll - sinYaw * sinPitch * cosRoll,
      cosYaw * cosPitch * cosRoll + sinYaw * sinPitch * sinRoll,
    );
  }

  /** The shortest turn from one way to another, each a metre long. */
  static FromUnitVectors(from: Spot, to: Spot): Quaternion {
    const near = Vector3.Dot(from, to) + 1;
    if (near < OPPOSITE) return (Math.abs(from.x) > Math.abs(from.z) ? new Quaternion(-from.y, from.x, 0, 0) : new Quaternion(0, -from.z, from.y, 0)).normalize();
    const { x, y, z } = Vector3.Cross(from, to);
    return new Quaternion(x, y, z, near).normalize();
  }

  /** The turn that has something's right, top and front go these ways, square to each other. */
  static RotationQuaternionFromAxis(right: Spot, up: Spot, ahead: Spot): Quaternion {
    const [r, u, a] = [right, up, ahead].map((axis) => Vector3.of(axis).normalize()) as [Vector3, Vector3, Vector3];
    const all = r.x + u.y + a.z;
    if (all > 0) {
      const s = 0.5 / Math.sqrt(all + 1);
      return new Quaternion((u.z - a.y) * s, (a.x - r.z) * s, (r.y - u.x) * s, 0.25 / s);
    }
    if (r.x > u.y && r.x > a.z) {
      const s = 2 * Math.sqrt(1 + r.x - u.y - a.z);
      return new Quaternion(0.25 * s, (u.x + r.y) / s, (a.x + r.z) / s, (u.z - a.y) / s);
    }
    if (u.y > a.z) {
      const s = 2 * Math.sqrt(1 + u.y - r.x - a.z);
      return new Quaternion((u.x + r.y) / s, 0.25 * s, (a.y + u.z) / s, (a.x - r.z) / s);
    }
    const s = 2 * Math.sqrt(1 + a.z - r.x - u.y);
    return new Quaternion((a.x + r.z) / s, (a.y + u.z) / s, 0.25 * s, (r.y - u.x) / s);
  }

  /** This share of the turn from one to the other, the short way round. */
  static Slerp(one: Quaternion, other: Quaternion, share: number): Quaternion {
    const dot = one.x * other.x + one.y * other.y + one.z * other.z + one.w * other.w;
    const [alike, side] = [Math.abs(dot), dot < 0 ? -1 : 1];
    const angle = Math.acos(Math.min(1, alike));
    const [from, to] = alike > ALIKE ? [1 - share, share] : [Math.sin((1 - share) * angle) / Math.sin(angle), Math.sin(share * angle) / Math.sin(angle)];
    const mix = (a: number, b: number) => a * from + b * to * side;
    return new Quaternion(mix(one.x, other.x), mix(one.y, other.y), mix(one.z, other.z), mix(one.w, other.w));
  }

  /** Turned so after having been turned as the other says. */
  multiply({ x, y, z, w }: Quaternion): Quaternion {
    return new Quaternion(
      this.w * x + this.x * w + this.y * z - this.z * y,
      this.w * y - this.x * z + this.y * w + this.z * x,
      this.w * z + this.x * y - this.y * x + this.z * w,
      this.w * w - this.x * x - this.y * y - this.z * z,
    );
  }

  normalize(): Quaternion {
    const long = Math.hypot(this.x, this.y, this.z, this.w) || 1;
    return new Quaternion(this.x / long, this.y / long, this.z / long, this.w / long);
  }
}
