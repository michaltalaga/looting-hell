import { CreateGround } from "@babylonjs/core";
import type { AbstractMesh, ArcRotateCamera, Material, Mesh, Scene, Vector3 } from "@babylonjs/core";
import type { LiquidKind, PropKind } from "../../../src/domain/model/battlefield.ts";
import { plainBeyond } from "../../../src/presentation/battle/babylon/pixel/pixelBeyond.ts";
import { PixelCanvas } from "../../../src/presentation/battle/babylon/pixel/pixelCanvas.ts";
import type { PixelView } from "../../../src/presentation/battle/babylon/pixel/pixelCanvas.ts";
import { faceOn } from "../../../src/presentation/battle/babylon/pixel/pixelFace.ts";
import type { PixelLens } from "../../../src/presentation/battle/babylon/pixel/pixelLens.ts";
import { sunFor } from "../../../src/presentation/battle/babylon/pixel/pixelLight.ts";
import { HIGHEST_PITCH, LOWEST_PITCH } from "../../../src/presentation/battle/boardSight.ts";
import type { StageLook, StageLookFactory, Standing, StandingBody } from "../../stage/stageLook.ts";
import { BACKDROP } from "../../stage/stageLook.ts";
import type { GameFigure } from "../gameFigures.ts";

/** How wide the ground is, in metres: far past the picture's edges even when it is looked at as low as it can be. */
const GROUND_SIZE = 1000;
const LEVEL = Math.PI / 2;

/** Pixel art as the battle's pixel looks draw it, through the same code, its pixels this many page pixels wide, seen through this lens: only the ground is plain, and it is always day. */
export const pixelLook = (pixelSize: number, lens: PixelLens): StageLookFactory => (scene, camera) => new PixelLook(scene, camera, { pixelSize, lens });

class PixelLook implements StageLook {
  private readonly scene: Scene;
  /** The camera the user moves: the pixel camera looks as it does. */
  private readonly hand: ArcRotateCamera;
  private readonly canvas: PixelCanvas;
  private readonly ground: Mesh;
  private bodies: readonly StandingBody[] = [];

  constructor(scene: Scene, camera: ArcRotateCamera, view: PixelView) {
    this.scene = scene;
    this.hand = camera;
    camera.lowerBetaLimit = LEVEL - HIGHEST_PITCH;
    camera.upperBetaLimit = LEVEL - LOWEST_PITCH;
    this.canvas = new PixelCanvas(scene, view, plainBeyond(BACKDROP), sunFor(yawOf(camera)));
    this.ground = CreateGround("ground", { width: GROUND_SIZE, height: GROUND_SIZE }, scene);
    this.ground.material = this.canvas.materials.plainGround(BACKDROP);
    // Eyes go where the heads are once this frame's moves were made.
    scene.onAfterAnimationsObservable.add(() => this.canvas.eyes.draw(this.bodies.flatMap(({ skeleton, figure }) => faceOn(skeleton, figure as GameFigure) ?? []), this.canvas.camera));
  }

  body(mesh: Mesh): void {
    this.canvas.fighters.body(mesh);
  }

  held(mesh: Mesh): void {
    this.canvas.fighters.held(mesh);
  }

  scenery(mesh: Mesh, kind: string): void {
    // The content's kinds of prop are the game's.
    this.canvas.scenery.dress(mesh, kind as PropKind);
  }

  surface(name: string): Material {
    return this.canvas.scenery.liquid(name as LiquidKind);
  }

  show({ meshes, surfaces, bodies }: Standing): void {
    this.bodies = bodies;
    const seen: AbstractMesh[] = [this.ground, ...meshes, ...this.canvas.eyes.drawn];
    this.canvas.list(seen, meshes.filter((mesh) => !surfaces.includes(mesh)), true);
  }

  draw(): void {
    // The scene is drawn by the pixel camera, so nothing else asks this one to follow the mouse.
    this.hand.update();
    this.follow();
    this.canvas.light.time += this.scene.getEngine().getDeltaTime() / 1000;
    this.canvas.render();
  }

  spotOf(at: Vector3, _width: number, height: number): { readonly x: number; readonly y: number } {
    return this.canvas.onPage(at, height);
  }

  dispose(): void {
    this.canvas.dispose();
  }

  /** Has the pixel camera see as much, from the same side, round the same spot, as the user's would. */
  private follow(): void {
    const { beta, radius, fov, position } = this.hand;
    this.canvas.lookFrom({ eye: position, yaw: yawOf(this.hand), pitch: LEVEL - beta, ahead: radius }, fov);
  }
}

/** Which way a camera looks, in radians: 0 is along +z. */
const yawOf = ({ alpha }: ArcRotateCamera): number => Math.atan2(-Math.cos(alpha), -Math.sin(alpha));
