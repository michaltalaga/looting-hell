import { Color3, Mesh, MeshBuilder, StandardMaterial, VertexBuffer } from "@babylonjs/core";
import type { DirectionalLight, Scene } from "@babylonjs/core";

/** The sky's colour by height above the horizon, in degrees: the fog's colour at the horizon, a warm band of far fires just above, the sky's colour overhead. */
const HORIZON = 0;
const FIRE_BAND = 7;
const HIGH = 25;
const OVERHEAD = 90;
/** The far fires' glow added to the fog's colour in the band just above the horizon. */
const FIRE_GLOW = new Color3(0.055, 0.02, -0.01);
/** How far from the fog's colour toward the sky's the sky has gone at 25 degrees. */
const HIGH_SHARE = 0.6;
const SKY_SEGMENTS = 24;
/** The moon's halo, as a share of its distance, and the moon itself, as a share of its halo. */
const HALO_SHARE = 0.25;
const MOON_SHARE = 0.17;
/** How opaque the halo is next to the moon; it fades to nothing at its rim. */
const HALO_OPACITY = 0.3;
const MOON_COLOUR = new Color3(0.86, 0.9, 1);
const HALO_COLOUR = new Color3(0.7, 0.76, 0.9);
const DISC_SIDES = 48;
/** The moon hangs a little nearer than the sky, so it is drawn over it. */
const MOON_DISTANCE_SHARE = 0.9;

/** A dome of night sky round the camera, dark overhead and lit by far fires at the horizon, and the moon where the moonlight comes from. */
export class NightSky {
  private readonly scene: Scene;
  private readonly moonLight: DirectionalLight;
  private readonly dome: Mesh;
  private readonly moon: Mesh;
  private readonly halo: Mesh;
  private readonly materials: StandardMaterial[] = [];
  private painted = "";

  constructor(scene: Scene, moonLight: DirectionalLight) {
    this.scene = scene;
    this.moonLight = moonLight;
    this.dome = MeshBuilder.CreateSphere("night sky", { diameter: 2, segments: SKY_SEGMENTS, sideOrientation: Mesh.BACKSIDE }, scene);
    this.dome.material = this.glowing("night sky", Color3.White(), false);
    this.halo = this.disc("moon halo", HALO_COLOUR, HALO_OPACITY);
    this.moon = this.disc("moon", MOON_COLOUR, 1);
    for (const mesh of [this.dome, this.halo, this.moon]) {
      mesh.infiniteDistance = true;
      mesh.isPickable = false;
      mesh.applyFog = false;
    }
  }

  /** Makes the sky this big round the camera, in metres: inside the camera's far limit. */
  resize(radius: number): void {
    this.dome.scaling.setAll(radius);
    const distance = radius * MOON_DISTANCE_SHARE;
    const from = this.moonLight.direction.normalizeToNew().scale(-distance);
    this.halo.position.copyFrom(from);
    this.halo.scaling.setAll(distance * HALO_SHARE);
    this.moon.position.copyFrom(from.scale(0.999));
    this.moon.scaling.setAll(distance * HALO_SHARE * MOON_SHARE);
  }

  /** Repaints the sky if the mood changed: the fog's colour at the horizon, the sky's overhead. */
  update(): void {
    const fog = this.scene.fogColor;
    const sky = this.scene.clearColor;
    const key = `${fog.toHexString()} ${sky.toHexString()}`;
    if (key === this.painted) return;
    this.painted = key;
    this.paint(fog, new Color3(sky.r, sky.g, sky.b));
  }

  dispose(): void {
    for (const mesh of [this.dome, this.halo, this.moon]) mesh.dispose();
    for (const material of this.materials) material.dispose();
  }

  private paint(fog: Color3, sky: Color3): void {
    const stops: readonly (readonly [number, Color3])[] = [
      [HORIZON, fog],
      [FIRE_BAND, fog.add(FIRE_GLOW)],
      [HIGH, Color3.Lerp(fog, sky, HIGH_SHARE)],
      [OVERHEAD, sky],
    ];
    const positions = this.dome.getVerticesData(VertexBuffer.PositionKind) ?? [];
    const colours: number[] = [];
    for (let index = 0; index < positions.length; index += 3) {
      const height = Math.abs((Math.asin(Math.max(-1, Math.min(1, positions[index + 1] as number))) * 180) / Math.PI);
      const colour = colourAt(height, stops);
      colours.push(colour.r, colour.g, colour.b, 1);
    }
    this.dome.setVerticesData(VertexBuffer.ColorKind, colours);
  }

  /** A flat round disc facing the camera, opaque or fading from its centre to nothing at its rim. */
  private disc(name: string, colour: Color3, centreOpacity: number): Mesh {
    const disc = MeshBuilder.CreateDisc(name, { radius: 1, tessellation: DISC_SIDES }, this.scene);
    disc.billboardMode = Mesh.BILLBOARDMODE_ALL;
    const positions = disc.getVerticesData(VertexBuffer.PositionKind) ?? [];
    const colours: number[] = [];
    for (let index = 0; index < positions.length; index += 3) {
      const centre = Math.hypot(positions[index] as number, positions[index + 1] as number) < 0.5;
      const opacity = centreOpacity < 1 ? (centre ? centreOpacity : 0) : 1;
      colours.push(1, 1, 1, opacity);
    }
    disc.setVerticesData(VertexBuffer.ColorKind, colours);
    disc.hasVertexAlpha = centreOpacity < 1;
    disc.material = this.glowing(name, colour, centreOpacity < 1);
    return disc;
  }

  /** Unlit, unfogged: its colour (times its vertices' colours) as it is. */
  private glowing(name: string, colour: Color3, seeThrough: boolean): StandardMaterial {
    const material = new StandardMaterial(name, this.scene);
    material.disableLighting = true;
    material.diffuseColor = Color3.Black();
    material.specularColor = Color3.Black();
    material.emissiveColor = colour;
    material.fogEnabled = false;
    material.backFaceCulling = false;
    if (seeThrough) material.alpha = 0.9999;
    this.materials.push(material);
    return material;
  }
}

/** The colour at this height, in degrees above the horizon: straight lines between the stops. */
function colourAt(height: number, stops: readonly (readonly [number, Color3])[]): Color3 {
  for (let stop = 1; stop < stops.length; stop++) {
    const [to, colour] = stops[stop] as readonly [number, Color3];
    const [from, before] = stops[stop - 1] as readonly [number, Color3];
    if (height <= to) return Color3.Lerp(before, colour, (height - from) / (to - from));
  }
  return (stops[stops.length - 1] as readonly [number, Color3])[1];
}
