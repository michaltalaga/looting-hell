import type { Scene } from "@babylonjs/core";
import { FreeCamera } from "@babylonjs/core";
import type { Point } from "../../../../domain/battle/point";
import { Matrix } from "../../../space/matrix";
import type { Spot } from "../../../space/vector3";
import { Vector3 } from "../../../space/vector3";
import { HIGHEST_PITCH, LOWEST_PITCH } from "../../boardSight";
import type { Look } from "../../storeysInView";
import { spotAsHigh } from "../../storeysInView";
import { engineVector } from "../engineSpace";
import type { PixelLens } from "./pixelLens";

/** How steeply it looks down at the start, in radians. */
const START_PITCH = 0.62;
/** Which way it looks at the start: up the board, a little across, so hexes and houses show two sides. */
export const START_YAW = -0.42;

/** A spot in the picture, in art pixels from its bottom left corner, and how deep it lies from the camera, in metres. */
export interface PictureSpot {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
}

/** Where a viewer stands: their eye, which way they look (0 is along +z) and how far down, in radians, and how many metres ahead lies what they look at. */
export interface Standpoint {
  readonly eye: { readonly x: number; readonly y: number; readonly z: number };
  readonly yaw: number;
  readonly pitch: number;
  readonly ahead: number;
}

/**
 * The pixel board's camera. Through a lens with parallel rays it moves by whole art pixels, so still things keep the
 * same pixels while it pans; through any other it moves evenly, as such steps would have the whole picture jump.
 */
export class PixelCamera {
  readonly camera: FreeCamera;
  /** Its turn about the upright, in radians: 0 looks along +z. */
  yaw = START_YAW;
  /** How high over the ground its aim is, in metres. */
  aimHeight = 0;
  private tilt = START_PITCH;
  private aim: Point = { x: 0, z: 0 };
  private columns = 1;
  private rows = 1;
  private perMetre = 1;
  /** How far from its aim it stands, in metres. */
  private distance = 1;
  /** Whether it stands in the scene, rather than over a board: what lies far beyond then moves only as it turns. */
  private stands = false;
  private readonly lens: PixelLens;
  /** The spot in the picture's middle, and the picture's own axes. */
  private middle = Vector3.Zero();
  private right = Vector3.Right();
  private up = Vector3.Up();
  private forward = Vector3.Forward();

  constructor(scene: Scene, lens: PixelLens) {
    this.lens = lens;
    this.camera = new FreeCamera("pixel camera", engineVector(Vector3.Zero()), scene);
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

  /** Art pixels to a metre this deep. */
  densityAt(depth: number): number {
    return this.perMetre / this.lens.spread(depth, this.distance);
  }

  /** How far the board has moved in the picture, in whole art pixels: what lies far beyond it moves along. */
  get drift(): { readonly x: number; readonly y: number } {
    const turned = this.distance * this.perMetre;
    if (this.stands) return { x: Math.round(this.yaw * turned), y: Math.round(-this.tilt * turned) };
    return { x: Math.round(Vector3.Dot(this.middle, this.right) * this.perMetre - this.columns / 2), y: Math.round(Vector3.Dot(this.middle, this.up) * this.perMetre - this.rows / 2) };
  }

  /** Aims at a spot on the ground at once. */
  aimAt(at: Point): void {
    this.aim = at;
  }

  /** Stands here at once and looks this way, however steeply, its aim so many metres ahead. */
  standAt({ eye, yaw, pitch, ahead }: Standpoint): void {
    this.stands = true;
    this.yaw = yaw;
    this.tilt = pitch;
    const level = ahead * Math.cos(pitch);
    this.aimAt({ x: eye.x + Math.sin(yaw) * level, z: eye.z + Math.cos(yaw) * level });
    this.aimHeight = eye.y - ahead * Math.sin(pitch);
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

  /** Readies the camera for a picture of this size and density, keeping its aim within `bounds`, where there are any. */
  place(picture: { readonly columns: number; readonly rows: number; readonly density: number }, bounds: { readonly width: number; readonly depth: number } | null): void {
    if (bounds) this.aim = { x: Math.min(bounds.width, Math.max(0, this.aim.x)), z: Math.min(bounds.depth, Math.max(0, this.aim.z)) };
    this.columns = picture.columns;
    this.rows = picture.rows;
    this.perMetre = picture.density;
    const [sinYaw, cosYaw, sinPitch, cosPitch] = [Math.sin(this.yaw), Math.cos(this.yaw), Math.sin(this.tilt), Math.cos(this.tilt)];
    this.forward = new Vector3(sinYaw * cosPitch, -sinPitch, cosYaw * cosPitch);
    this.right = new Vector3(cosYaw, 0, -sinYaw);
    this.up = Vector3.Cross(this.forward, this.right);
    const aim = new Vector3(this.aim.x, this.aimHeight, this.aim.z);
    this.middle = aim;
    if (this.lens.holdsStill) {
      for (const axis of [this.right, this.up]) this.middle = this.middle.add(axis.scale(this.toWhole(Vector3.Dot(aim, axis))));
    }
    const [wide, high] = [this.columns / this.perMetre, this.rows / this.perMetre];
    this.distance = this.lens.distanceFor(high);
    this.camera.position.copyFrom(engineVector(this.middle.subtract(this.forward.scale(this.distance))));
    this.camera.rotation.set(this.tilt, this.yaw, 0);
    this.lens.fit(this.camera, wide, high);
  }

  /** Where a spot in the world falls in the picture. */
  spotOf(at: Spot): PictureSpot {
    const way = Vector3.of(at).subtract(this.middle);
    const depth = Vector3.Dot(way, this.forward) + this.distance;
    const density = this.densityAt(depth);
    return { x: Vector3.Dot(way, this.right) * density + this.columns / 2, y: Vector3.Dot(way, this.up) * density + this.rows / 2, depth };
  }

  /** The way from a spot in the world to the viewer. */
  towardViewer(at: Spot): Vector3 {
    const { x, y, depth } = this.spotOf(at);
    return this.worldAt(x, y, depth - 1).subtract(at).normalize();
  }

  /** Lays a unit square over these whole art pixels, this deep behind the picture. */
  squareAt(left: number, bottom: number, depth: number, width: number, height: number): Matrix {
    const corner = this.worldAt(left, bottom, depth);
    const density = this.densityAt(depth);
    const [across, along] = [this.right.scale(width / density), this.up.scale(height / density)];
    return Matrix.FromAxes(across, along, this.forward).multiply(Matrix.Translation(corner.x, corner.y, corner.z));
  }

  /** The way the viewer looks through a spot in the picture. */
  lookThrough(x: number, y: number): Look {
    const seen = this.worldAt(x, y, this.distance);
    const step = this.worldAt(x, y, this.distance + 1).subtract(seen);
    return { from: seen.subtract(step.scale(this.distance)), step };
  }

  /** The spot on the ground seen at a spot in the picture, or null where it shows none: at the horizon or over it. */
  groundAt(x: number, y: number): Point | null {
    return spotAsHigh(this.lookThrough(x, y), 0);
  }

  /** What lies at a spot in the picture this deep. */
  private worldAt(x: number, y: number, depth: number): Vector3 {
    const density = this.densityAt(depth);
    return this.middle
      .add(this.right.scale((x - this.columns / 2) / density))
      .add(this.up.scale((y - this.rows / 2) / density))
      .add(this.forward.scale(depth - this.distance));
  }

  /** The step from a distance to the nearest whole art pixel. */
  private toWhole(metres: number): number {
    return Math.round(metres * this.perMetre) / this.perMetre - metres;
  }
}
