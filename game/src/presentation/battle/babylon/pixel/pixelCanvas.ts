import type { AbstractEngine, AbstractMesh, Mesh, Scene } from "@babylonjs/core";
import { Color4, PBRMaterial, Vector3 } from "@babylonjs/core";
import type { Spot } from "../../../space/vector3";
import type { Look } from "../../storeysInView";
import type { FighterDress } from "../babylonFigures";
import type { SceneryLook } from "../surfaceLook";
import type { PixelBeyond } from "./pixelBeyond";
import type { PictureSpot, Standpoint } from "./pixelCamera";
import { PixelCamera } from "./pixelCamera";
import { PixelEyes } from "./pixelEyes";
import type { PixelLens } from "./pixelLens";
import { PixelLight } from "./pixelLight";
import { PixelMaterials } from "./pixelMaterials";
import { PixelPicture } from "./pixelPicture";
import { keepsPicture, PixelSurfaces } from "./pixelSurfaces";
import type { PixelTouch } from "./touches/pixelTouch";

/** How a scene shows in pixels: how many page pixels wide each is, asked anew for each size of the canvas, and how the camera sees depth. */
export interface PixelView {
  readonly pixelSize: number;
  readonly lens: PixelLens;
}

/** A spot of the scene on the page, in page pixels from the canvas's top left, with how deep it lies in metres and the page pixels to a metre there. */
export interface PageSpot extends PictureSpot {
  readonly perMetre: number;
}

/**
 * A scene drawn as pixel art on a canvas: what dresses its fighters and scenery, its light, its camera, and the
 * picture made of it. Every view that draws pixel art, the battle's and the content editor's, draws through this,
 * so a thing looks the same in all of them.
 */
export class PixelCanvas {
  readonly light: PixelLight;
  readonly camera: PixelCamera;
  readonly materials: PixelMaterials;
  readonly eyes: PixelEyes;
  /** Draws fighters' own pictures, and what they hold in flat colours. */
  readonly fighters: FighterDress;
  readonly scenery: SceneryLook;
  /** Page pixels to a metre at the camera's aim; 0 until it is set. */
  perMetre = 0;
  /** Whether it shows a cellar, with nothing but the dark round it. */
  isUnderground = false;
  /** Whether what lies round it is the night on earth, and no hell. */
  isNightAround = false;
  private readonly engine: AbstractEngine;
  private readonly picture: PixelPicture;
  private readonly view: PixelView;
  private listed = 0;

  /** `toSun`: the way to the sun, which stays where it is however the camera turns, and so do the shadows. `touches`: what is laid over the finished picture, such as mist. */
  constructor(scene: Scene, view: PixelView, beyond: PixelBeyond, toSun: Vector3, touches: readonly PixelTouch[] = []) {
    this.engine = scene.getEngine();
    this.light = new PixelLight(toSun);
    this.view = view;
    const { lens } = view;
    scene.skipPointerMovePicking = true;
    scene.clearColor = new Color4(0, 0, 0, 1);
    this.camera = new PixelCamera(scene, lens);
    // The scene itself draws nothing: everything goes through the picture's own targets.
    scene.activeCamera = this.camera.camera;
    this.camera.camera.layerMask = 0;
    this.materials = new PixelMaterials(scene, this.light);
    this.picture = new PixelPicture(scene, this, { lens, pressed: this.materials.pressed, beyond, touches });
    this.eyes = new PixelEyes(scene, this.materials);
    this.fighters = dressedBy(this.materials);
    this.scenery = new PixelSurfaces(this.materials);
  }

  /** Whether all that makes the picture has compiled. */
  get isReady(): boolean {
    return this.picture.isReady;
  }

  /** The canvas's height on the page, in pixels. */
  get pageHeight(): number {
    return this.engine.getRenderHeight() * this.engine.getHardwareScalingLevel();
  }

  /** Readies the picture for the canvas's size as it is now, and the camera for it. */
  place(): void {
    const [width, height] = [this.engine.getRenderWidth(), this.engine.getRenderHeight()];
    const pixel = this.canvasPixel;
    const size = { columns: Math.max(1, Math.ceil(width / pixel)), rows: Math.max(1, Math.ceil(height / pixel)), pixel };
    this.picture.resize(size);
    this.camera.place({ ...size, density: this.perMetre / this.pagePixel });
  }

  /** Has the scene seen from here, `opening` radians of it from the picture's top to its bottom, and lights the lamps near there. */
  lookFrom(viewer: Standpoint, opening: number): void {
    this.camera.standAt(viewer);
    this.perMetre = this.pageHeight / (2 * viewer.ahead * Math.tan(opening / 2));
    this.place();
    this.light.lightNear(this.camera.target);
  }

  /** Where a spot of the scene is on a canvas this many page pixels high. */
  onPage(at: Spot, canvasHeight: number): PageSpot {
    const spot = this.camera.spotOf(at);
    return { x: spot.x * this.pagePixel, y: canvasHeight - spot.y * this.pagePixel, depth: spot.depth, perMetre: this.camera.densityAt(spot.depth) * this.pagePixel };
  }

  /** The way the viewer looks through this spot of a canvas this many page pixels high. */
  lookThrough(x: number, y: number, canvasHeight: number): Look {
    return this.camera.lookThrough(x / this.pagePixel, (canvasHeight - y) / this.pagePixel);
  }

  /** What is in the picture, and which of it throws a shadow: taken in when there is more or less of it than before, or when `anew`. */
  list(seen: readonly AbstractMesh[], casters: readonly AbstractMesh[], anew = false): void {
    if (!anew && seen.length === this.listed) return;
    this.listed = seen.length;
    this.picture.list([...seen], [...casters]);
  }

  /** Draws the scene as it is now, and puts the picture on the canvas. */
  render(): void {
    this.materials.pointsAcross = this.picture.across;
    this.materials.update();
    this.picture.draw({ isUnderground: this.isUnderground, isNightAround: this.isNightAround });
  }

  dispose(): void {
    this.picture.dispose();
    this.eyes.dispose();
    this.materials.dispose();
  }

  /** The canvas's own pixels to an art pixel: whole, so all are the same size. */
  private get canvasPixel(): number {
    return Math.max(1, Math.round(this.view.pixelSize / this.engine.getHardwareScalingLevel()));
  }

  /** An art pixel's size on the page. */
  private get pagePixel(): number {
    return this.canvasPixel * this.engine.getHardwareScalingLevel();
  }
}

/** Draws fighters' own pictures and what they hold in pixel materials. */
function dressedBy(materials: PixelMaterials): FighterDress {
  const plain = (mesh: Mesh) => {
    if (mesh.material instanceof PBRMaterial) mesh.material = materials.held(mesh.material.albedoColor.toGammaSpace());
  };
  return {
    held(mesh) {
      if (!keepsPicture(mesh, materials, "figure")) plain(mesh);
    },
    body: (mesh) => {
      const picture = mesh.material instanceof PBRMaterial ? mesh.material.albedoTexture : null;
      if (picture) mesh.material = materials.figure(picture.uniqueId.toString(), picture);
      else plain(mesh);
    },
  };
}
