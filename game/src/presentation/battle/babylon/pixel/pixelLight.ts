import { Vector2, Vector3 } from "@babylonjs/core";
import type { ShaderMaterial } from "@babylonjs/core";
import { oklabOf } from "./oklab";
import { MOST_LAMPS } from "./pixelShaders";

/** Where the light comes from as the viewer sees it: from the left, above and a little in front, whichever way the camera turns. */
const SUN = { right: -0.62, up: 0.62, toward: 0.48 };
/** How far shadows reach along the ground for each metre of height: shorter than the sun's height says, so tall houses don't black out the board. */
const SHADOW_REACH = 0.55;

/** How much a lamp lightens what it lights, and how strongly it colours it, in Oklab. */
const LAMP_LIGHTER = 0.05;
const LAMP_COLOURS = 0.027;

/** A lamp or a fire that lights what is near it: how far, in metres, and in what colour. */
export interface PixelLamp {
  readonly at: Vector3;
  readonly reach: number;
  readonly colour: string;
}

/** The light every pixel material shares: a sun that turns with the camera, how dark the night is, the lamps, and the time fires flicker by. */
export class PixelLight {
  /** The way to the sun. */
  readonly sun = new Vector3(0, 1, 0);
  /** Where a metre of height throws its shadow, along x and z. */
  readonly slant = new Vector2(0, 0);
  /** 0 for day, 1 for a pitch-black night. */
  night = 0;
  time = 0;
  private lamps: readonly PixelLamp[] = [];
  private readonly lampFloats: number[] = Array.from({ length: MOST_LAMPS * 4 }, () => 0);
  private readonly tintFloats: number[] = Array.from({ length: MOST_LAMPS * 3 }, () => 0);
  private lampCount = 0;

  shine(lamps: readonly PixelLamp[]): void {
    this.lamps = lamps;
  }

  /** Turns the light with a camera looking this way (its yaw, in radians), and lights the lamps nearest to where it aims. */
  follow(yaw: number, aim: { readonly x: number; readonly z: number }): void {
    const [right, ahead] = [{ x: Math.cos(yaw), z: -Math.sin(yaw) }, { x: Math.sin(yaw), z: Math.cos(yaw) }];
    this.sun.set(right.x * SUN.right - ahead.x * SUN.toward, SUN.up, right.z * SUN.right - ahead.z * SUN.toward).normalize();
    this.slant.set((-this.sun.x / this.sun.y) * SHADOW_REACH, (-this.sun.z / this.sun.y) * SHADOW_REACH);
    const near = [...this.lamps].sort((a, b) => distance(a.at, aim) - distance(b.at, aim)).slice(0, MOST_LAMPS);
    near.forEach((lamp, index) => {
      this.lampFloats.splice(index * 4, 4, lamp.at.x, lamp.at.y, lamp.at.z, lamp.reach);
      this.tintFloats.splice(index * 3, 3, ...tintOf(lamp.colour));
    });
    this.lampCount = near.length;
  }

  /** Gives a material the light as it is now. */
  fall(material: ShaderMaterial): void {
    material.setVector3("sun", this.sun);
    material.setVector2("slant", this.slant);
    material.setFloat("night", this.night);
    material.setFloat("time", this.time);
    material.setInt("lampCount", this.lampCount);
    material.setArray4("lamps", this.lampFloats);
    material.setArray3("lampTints", this.tintFloats);
  }
}

/** What light of this colour adds to what it falls on: always as strong, only its hue its own. */
function tintOf(colour: string): [number, number, number] {
  const [, red, yellow] = oklabOf(colour);
  const strength = LAMP_COLOURS / Math.max(Math.hypot(red, yellow), 0.001);
  return [LAMP_LIGHTER, red * strength, yellow * strength];
}

function distance(at: { readonly x: number; readonly z: number }, to: { readonly x: number; readonly z: number }): number {
  return Math.hypot(at.x - to.x, at.z - to.z);
}
