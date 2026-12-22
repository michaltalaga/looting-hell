import { Camera, FreeCamera, Matrix, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { Point } from "../../../../domain/battle/point";

/** How far back the camera stands and how deep it sees, in metres; its rays are parallel, so this changes nothing in the picture. */
const STAND_BACK = 90;
export const NEAREST = 1;
export const FARTHEST = 200;
/** How steeply it looks down, in radians: at the start, and the limits. */
const START_PITCH = 0.62;
const LOWEST_PITCH = 0.42;
const HIGHEST_PITCH = 1.2;
/** Which way it looks at the start: up the board, a little across, so hexes and houses show two sides. */
const START_YAW = -0.42;
/** How much of the way to where it glides is left after a second. */
const GLIDE_LEFT = 0.004;
/** Nearer than this to where it glides, in metres, it has arrived. */
const ARRIVED = 0.02;

/** A spot in the picture, in art pixels from its bottom left corner, and how deep behind it lies, in metres. */
export interface PictureSpot {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

/**
 * The pixel board's camera: parallel rays, so everything keeps its size in pixels wherever it stands. It moves by
 * whole art pixels, so still things keep the same pixels while it pans.
 */
export class PixelCamera {
  readonly camera: FreeCamera;
  /** Its turn about the upright, in radians: 0 looks along +z. */
  yaw = START_YAW;
  private tilt = START_PITCH;
  private aim: Point = { x: 0, z: 0 };
  private goal: Point | null = null;
  private columns = 1;
  private rows = 1;
  private perMetre = 1;
  /** The spot in the picture's middle, on a whole art pixel, and the picture's own axes. */
  private readonly middle = new Vector3();
  private readonly right = new Vector3(1, 0, 0);
  private readonly up = new Vector3(0, 1, 0);
  private readonly forward = new Vector3(0, 0, 1);

  constructor(scene: Scene) {
    this.camera = new FreeCamera("pixel camera", Vector3.Zero(), scene);
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.minZ = NEAREST;
    this.camera.maxZ = FARTHEST;
  }

  get pitch(): number {
    return this.tilt;
  }

  set pitch(radians: number) {
    this.tilt = Math.min(HIGHEST_PITCH, Math.max(LOWEST_PITCH, radians));
  }

  get target(): Point {
    return this.aim;
  }

  /** Art pixels to a metre. */
  get density(): number {
    return this.perMetre;
  }

  /** Aims at a spot on the ground at once. */
  aimAt(at: Point): void {
    this.aim = at;
    this.goal = null;
  }

  /** Glides until it aims at this spot, unless it is moved by hand first. */
  glideTo(at: Point): void {
    this.goal = at;
  }

  startView(): void {
    this.yaw = START_YAW;
    this.tilt = START_PITCH;
  }

  /** Moves the aim, in metres to its right and forward as it looks. */
  pan(right: number, forward: number): void {
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.aimAt({ x: this.aim.x + cos * right + sin * forward, z: this.aim.z - sin * right + cos * forward });
  }

  /** Readies the camera for a picture of this size and density, keeping its aim within `bounds`. */
  place(picture: { readonly columns: number; readonly rows: number; readonly density: number }, bounds: { readonly width: number; readonly depth: number }, seconds: number): void {
    this.glide(seconds);
    this.aim = { x: Math.min(bounds.width, Math.max(0, this.aim.x)), z: Math.min(bounds.depth, Math.max(0, this.aim.z)) };
    this.columns = picture.columns;
    this.rows = picture.rows;
    this.perMetre = picture.density;
    const [sinYaw, cosYaw, sinPitch, cosPitch] = [Math.sin(this.yaw), Math.cos(this.yaw), Math.sin(this.tilt), Math.cos(this.tilt)];
    this.forward.set(sinYaw * cosPitch, -sinPitch, cosYaw * cosPitch);
    this.right.set(cosYaw, 0, -sinYaw);
    Vector3.CrossToRef(this.forward, this.right, this.up);
    const aim = new Vector3(this.aim.x, 0, this.aim.z);
    this.middle.copyFrom(aim).addInPlace(this.right.scale(this.toWhole(Vector3.Dot(aim, this.right)))).addInPlace(this.up.scale(this.toWhole(Vector3.Dot(aim, this.up))));
    this.camera.position.copyFrom(this.middle).subtractInPlace(this.forward.scale(STAND_BACK));
    this.camera.rotation.set(this.tilt, this.yaw, 0);
    const [halfWidth, halfHeight] = [this.columns / 2 / this.perMetre, this.rows / 2 / this.perMetre];
    this.camera.orthoLeft = -halfWidth;
    this.camera.orthoRight = halfWidth;
    this.camera.orthoTop = halfHeight;
    this.camera.orthoBottom = -halfHeight;
  }

  /** Where a spot in the world falls in the picture. */
  spotOf(at: Vector3): PictureSpot {
    const way = at.subtract(this.middle);
    return {
      x: Vector3.Dot(way, this.right) * this.perMetre + this.columns / 2,
      y: Vector3.Dot(way, this.up) * this.perMetre + this.rows / 2,
      depth: Vector3.Dot(way, this.forward) + STAND_BACK,
    };
  }

  /** The way from what is seen to the viewer. */
  get towardViewer(): Vector3 {
    return this.forward.negate();
  }

  /** Lays a unit square over these whole art pixels, this deep behind the picture. */
  squareAt(left: number, bottom: number, depth: number, width: number, height: number): Matrix {
    const corner = this.onPicture(left, bottom).addInPlace(this.forward.scale(depth - STAND_BACK));
    const [across, along] = [this.right.scale(width / this.perMetre), this.up.scale(height / this.perMetre)];
    return Matrix.FromValues(across.x, across.y, across.z, 0, along.x, along.y, along.z, 0, this.forward.x, this.forward.y, this.forward.z, 0, corner.x, corner.y, corner.z, 1);
  }

  /** The spot on the ground seen at a spot in the picture. */
  groundAt(x: number, y: number): Point {
    const on = this.onPicture(x, y);
    const along = on.y / Math.sin(this.tilt);
    return { x: on.x + this.forward.x * along, z: on.z + this.forward.z * along };
  }

  /** Where a spot of the picture is in the world, on the plane through its middle. */
  private onPicture(x: number, y: number): Vector3 {
    return this.middle.add(this.right.scale((x - this.columns / 2) / this.perMetre)).addInPlace(this.up.scale((y - this.rows / 2) / this.perMetre));
  }

  /** The step from a distance to the nearest whole art pixel. */
  private toWhole(metres: number): number {
    return Math.round(metres * this.perMetre) / this.perMetre - metres;
  }

  private glide(seconds: number): void {
    if (!this.goal) return;
    const left = GLIDE_LEFT ** seconds;
    this.aim = { x: this.goal.x + (this.aim.x - this.goal.x) * left, z: this.goal.z + (this.aim.z - this.goal.z) * left };
    if (Math.hypot(this.goal.x - this.aim.x, this.goal.z - this.aim.z) < ARRIVED) this.aimAt(this.goal);
  }
}
