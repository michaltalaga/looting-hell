import type { Effect, ShaderMaterial } from "@babylonjs/core";
import { Vector2, Vector3 } from "@babylonjs/core";
import type { Spot } from "../../../space/vector3";
import { oklabOf } from "./oklab";
import { MOST_LAMPS } from "./pixelShaders";

/** Where the sun stands for a viewer who has it well placed: on their left, high, and a little behind them. */
const WELL_PLACED = { right: -0.62, up: 0.62, toward: 0.48 };
/** How far shadows reach along the ground for each metre of height: shorter than the sun's height says, so tall houses don't black out the board. */
const SHADOW_REACH = 0.55;

/** How much a lamp lightens what it lights, and how strongly it colours it, in Oklab. */
const LAMP_LIGHTER = 0.05;
const LAMP_COLOURS = 0.027;

/** A lamp or a fire that lights what is near it: how far, in metres, and in what colour; and how far the air round it glows, where it does. */
export interface PixelLamp {
  readonly at: Spot;
  readonly reach: number;
  readonly colour: string;
  readonly halo?: number;
}

/** The way to a sun that is well placed for whoever looks this way (0 is along +z), in radians: how a view opens. */
export function sunFor(yaw: number): Vector3 {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const { right, up, toward } = WELL_PLACED;
  return new Vector3(cos * right - sin * toward, up, -sin * right - cos * toward);
}

/** The light every pixel material shares: a sun that stays where it is however the camera turns, how dark the night is, the lamps, and the time fires flicker by. */
export class PixelLight {
  /** The way to the sun. */
  readonly sun: Vector3;
  /** Where a metre of height throws its shadow, along x and z. */
  readonly slant: Vector2;
  /** 0 for day, 1 for a pitch-black night. */
  night = 0;
  time = 0;
  private lamps: readonly PixelLamp[] = [];
  private readonly lampFloats: number[] = Array.from({ length: MOST_LAMPS * 4 }, () => 0);
  private readonly tintFloats: number[] = Array.from({ length: MOST_LAMPS * 3 }, () => 0);
  private near: readonly PixelLamp[] = [];

  constructor(toSun: Vector3) {
    this.sun = toSun.normalizeToNew();
    this.slant = new Vector2(-this.sun.x, -this.sun.z).scaleInPlace(SHADOW_REACH / this.sun.y);
  }

  shine(lamps: readonly PixelLamp[]): void {
    this.lamps = lamps;
  }

  /** Lights the lamps nearest to where the camera aims, of those that are in view. */
  lightNear(aim: { readonly x: number; readonly z: number }, shows: (at: Spot) => boolean = () => true): void {
    const near = this.lamps.filter(({ at }) => shows(at)).sort((a, b) => distance(a.at, aim) - distance(b.at, aim)).slice(0, MOST_LAMPS);
    near.forEach((lamp, index) => {
      this.lampFloats.splice(index * 4, 4, lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach);
      this.tintFloats.splice(index * 3, 3, ...tintOf(lamp.colour));
    });
    this.near = near;
  }

  /** The lamps that are lit now, those nearest to where the camera aims. */
  get lit(): readonly PixelLamp[] {
    return this.near;
  }

  /** Gives a material the light as it is now. */
  fall(material: ShaderMaterial): void {
    material.setVector3("sun", this.sun);
    material.setVector2("slant", this.slant);
    material.setFloat("night", this.night);
    material.setFloat("time", this.time);
    this.giveLamps(material);
  }

  /** Gives a shader the lamps that are lit now: `lampCount`, `lamps` and `lampTints`. */
  giveLamps(to: Pick<ShaderMaterial, "setInt" | "setArray4" | "setArray3"> | Pick<Effect, "setInt" | "setArray4" | "setArray3">): void {
    to.setInt("lampCount", this.near.length);
    to.setArray4("lamps", this.lampFloats);
    to.setArray3("lampTints", this.tintFloats);
  }
}

/** What light of this colour adds to what it falls on: always as strong, only its hue its own. */
export function tintOf(colour: string): [number, number, number] {
  const [, red, yellow] = oklabOf(colour);
  const strength = LAMP_COLOURS / Math.max(Math.hypot(red, yellow), 0.001);
  return [LAMP_LIGHTER, red * strength, yellow * strength];
}

function distance(at: { readonly x: number; readonly z: number }, to: { readonly x: number; readonly z: number }): number {
  return Math.hypot(at.x - to.x, at.z - to.z);
}
