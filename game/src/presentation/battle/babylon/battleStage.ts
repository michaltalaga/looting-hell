import type { AbstractEngine } from "@babylonjs/core";
import { ArcRotateCamera, DirectionalLight, HemisphericLight, Material, Matrix, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { FighterShown } from "../../../application/view/battle/battlePicture";
import type { BattleMoment } from "../../../application/view/battle/battleToShow";
import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { Point } from "../../../domain/battle/point";
import { floorHeight } from "../../../domain/battle/storeys";
import type { Spot } from "../../dom/coverings";
import type { Spot as InScene } from "../../space/vector3";
import type { Sight, SightKeeper } from "../boardSight";
import { distanceFor, FIELD_OF_VIEW, HIGHEST_PITCH, isSamePlace, LEAST_HIGH, LOWEST_PITCH, mostHigh } from "../boardSight";
import type { BoardStage, BodyPart, Picked, Placed, ScreenSpot, StageFrame } from "../boardStage";
import { FighterCrowd } from "../crowd/fighterCrowd";
import type { FighterFigure } from "../fighterFigure";
import type { ModelUrl } from "../modelCatalogue";
import type { SeenSpot } from "../pickOnBoard";
import { onBoard, pickOnBoard } from "../pickOnBoard";
import type { Look, StoreysInView } from "../storeysInView";
import { spotAsHigh } from "../storeysInView";
import type { AtmosphereFactory, BoardAtmosphere } from "./atmosphere/boardAtmosphere";
import { BabylonFigures } from "./babylonFigures";
import { BloodView } from "./blood/bloodView";
import type { BoardGroundFactory } from "./boardGround";
import { BoardView } from "./boardView";
import { engineVector } from "./engineSpace";
import { farBySize } from "./fighterDetail";
import type { FighterLight, FighterLightFactory } from "./fighterLight";
import { FootPools, softPools } from "./footPools";
import type { ReadModel } from "./modelLibrary";
import { ModelLibrary } from "./modelLibrary";
import { applyMood, showSky } from "./mood";
import { PowderView } from "./shots/powderView";
import { over, partAt, StagePlay } from "./stagePlay";
import type { SurfaceLookFactory } from "./surfaceLook";

const SHADOW_MAP_SIZE = 2048;
/** The way moonlight travels: from high in the north, toward the camera as it first looks up the board. */
const MOON_DIRECTION = new Vector3(0.35, -0.42, -0.84);
const QUARTER_TURN = Math.PI / 2;
/** The camera's angle from straight overhead at the start, in radians, and how low and high it may go. */
const CAMERA_TILT = 0.8;
const LOWEST_TILT = QUARTER_TURN - HIGHEST_PITCH;
const HIGHEST_TILT = QUARTER_TURN - LOWEST_PITCH;
/** How far back the camera starts, in board lengths: far enough to see both sides' set-up strips. */
const CAMERA_DISTANCE = 1.15;

/** Makes the engine that draws on the canvas: WebGL in the browser, a stand-in in tests. */
export type EngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** How the stage shows things that are only for show: the scenery's look, the ground, and the air over the board. */
export interface StageLooks {
  readonly surfaces: SurfaceLookFactory;
  /** What the board stands on. */
  readonly ground: BoardGroundFactory;
  readonly atmosphere: AtmosphereFactory;
  /** Light for the fighters alone; without it, they have only the board's. */
  readonly fighterLight?: FighterLightFactory;
  /** Shows a board as these last saw it, and keeps for them how it was left; without them, every board opens whole. */
  readonly sights?: SightKeeper;
}

/**
 * The 3D battlefield: the board in its mood, the fighters in their light, a camera that turns, pans
 * and zooms, and finding what a click landed on.
 */
export class BattleStage implements BoardStage {
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  readonly crowd: FighterCrowd;
  private readonly figures: BabylonFigures;
  private readonly sky: HemisphericLight;
  private readonly moon: DirectionalLight;
  private readonly shadows: ShadowGenerator;
  private readonly boardView: BoardView;
  private readonly footPools: FootPools;
  private readonly blood: BloodView;
  private readonly play: StagePlay;
  private readonly powderView: PowderView;
  private readonly atmosphere: BoardAtmosphere;
  private readonly fighterLight: FighterLight | undefined;
  private readonly sights: SightKeeper | null;
  private shownBoard: BoardPicture | null = null;
  private boardShown: Promise<void> = Promise.resolve();
  private boardPending = false;
  private casterCount = -1;

  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, looks: StageLooks) {
    this.sights = looks.sights ?? null;
    this.scene = new Scene(engine);
    this.scene.skipPointerMovePicking = true;
    // Looking north up the board from its south edge.
    this.camera = new ArcRotateCamera("camera", -QUARTER_TURN, CAMERA_TILT, 30, Vector3.Zero(), this.scene);
    this.camera.fov = FIELD_OF_VIEW;
    this.camera.lowerBetaLimit = LOWEST_TILT;
    this.camera.upperBetaLimit = HIGHEST_TILT;
    this.camera.lowerRadiusLimit = this.distanceFor(LEAST_HIGH);
    this.camera.minZ = 0.3;
    this.sky = new HemisphericLight("sky", new Vector3(0, 1, 0), this.scene);
    this.moon = new DirectionalLight("moon", MOON_DIRECTION.normalizeToNew(), this.scene);
    this.moon.position = new Vector3(0, 30, 0);
    this.shadows = new ShadowGenerator(SHADOW_MAP_SIZE, this.moon);
    this.shadows.usePercentageCloserFiltering = true;
    const library = new ModelLibrary(this.scene, read);
    const surfaces = looks.surfaces(this.scene);
    const ground = looks.ground(this.scene, surfaces);
    this.boardView = new BoardView(this.scene, ground, surfaces, library, modelUrl);
    this.fighterLight = looks.fighterLight?.(this.scene, this.camera);
    this.figures = new BabylonFigures(this.scene, library, this.fighterLight);
    this.crowd = new FighterCrowd(this.figures, farBySize(this.camera, engine));
    this.footPools = new FootPools(this.scene, softPools(this.scene));
    this.play = new StagePlay({ scene: this.scene, crowd: this.crowd, moving: this.boardView, footPools: this.footPools });
    this.blood = new BloodView(this.scene);
    this.powderView = new PowderView(this.scene);
    this.atmosphere = looks.atmosphere({ scene: this.scene, camera: this.camera, moon: this.moon });
  }

  /** What of the board was in view in the last frame. */
  protected get storeys(): StoreysInView {
    return this.play.storeys;
  }

  /** Resolves once the board last asked for is drawn. */
  get ready(): Promise<void> {
    return this.boardShown;
  }

  get isReady(): boolean {
    return this.play.isDrawn;
  }

  expect(figures: readonly FighterFigure[]): void {
    this.play.expect(figures);
  }

  get isExpecting(): boolean {
    return this.play.isExpecting;
  }

  draw(frame: StageFrame): void {
    const seconds = this.play.step;
    if (frame.field.board !== this.shownBoard) this.showBoard(frame.field.board, frame);
    this.play.follow(frame, seconds, this.boardPending);
    this.keepCameraOnBoard();
    this.blood.draw(this.play.blood);
    this.powderView.draw(this.play.smoke, this.camera);
    this.castShadows();
    this.atmosphere.update(seconds, this.storeys.isUnderground);
    showSky(this.scene, frame.field.board.mood, this.storeys.isUnderground);
    this.play.makeReady(this.isReady);
  }

  announce(event: BattleMoment): void {
    this.play.announce(event);
  }

  pick(x: number, y: number, width: number, height: number, fighters: readonly FighterShown[]): Picked {
    return pickOnBoard({ x, y }, this.storeys.amongFighters(fighters), {
      seenAt: (at, high) => this.onPage(over(at, high), width, height),
      house: () => this.boardView.houseAt({ x, y }, (spot) => this.onPage(spot, width, height)),
      things: this.play.things,
      ground: () => this.storeys.met(this.lookThrough(x, y, width, height)),
      board: this.shownBoard,
    });
  }

  groundPoint(x: number, y: number, width: number, height: number): Point | null {
    return onBoard(this.storeys.met(this.lookThrough(x, y, width, height)), this.shownBoard);
  }

  groundAt(x: number, y: number, width: number, height: number): Point | null {
    return spotAsHigh(this.lookThrough(x, y, width, height), floorHeight(this.storeys.level));
  }

  /** The way the viewer looks through a spot of a canvas of this size. */
  private lookThrough(x: number, y: number, width: number, height: number): Look {
    const view = this.camera.getViewMatrix();
    const projection = this.camera.getProjectionMatrix();
    const near = Vector3.Unproject(new Vector3(x, y, 0), width, height, Matrix.Identity(), view, projection);
    const far = Vector3.Unproject(new Vector3(x, y, 1), width, height, Matrix.Identity(), view, projection);
    return { from: near, step: far.subtract(near) };
  }

  /** Where these fighters' heads are on a canvas of this size. */
  screenSpots(fighters: readonly Placed[], width: number, height: number, part: BodyPart = "head"): ScreenSpot[] {
    return fighters.map((fighter) => {
      const { x, y } = this.projected(partAt(fighter.at, part), width, height);
      return { fighterId: fighter.id, x, y };
    });
  }

  spotsOver(fighterId: string, width: number, height: number): readonly Spot[] {
    return this.play.spotsOver(fighterId, (spot) => this.onPage(spot, width, height));
  }

  /** Moves the camera's aim across the board, in metres to its right and forward as the camera looks. */
  pan(right: number, forward: number): void {
    const facing = this.camera.alpha + Math.PI;
    const target = this.camera.target;
    this.aimAt(target.x + Math.cos(facing) * forward + Math.sin(facing) * right, target.z + Math.sin(facing) * forward - Math.cos(facing) * right);
  }

  /** Turns the camera round its aim by this angle, in radians: more than 0 to look farther left. */
  turn(radians: number): void {
    this.camera.alpha += radians;
  }

  /** Moves the camera nearer its aim (more than 0) or farther (less than 0): by e (about 2.7) times for each 1, within its limits. */
  zoom(steps: number): void {
    const nearest = this.camera.lowerRadiusLimit ?? 0;
    const farthest = this.camera.upperRadiusLimit ?? Infinity;
    this.camera.radius = Math.min(farthest, Math.max(nearest, this.camera.radius * Math.exp(-steps)));
  }

  get sight(): Sight | null {
    if (!this.shownBoard) return null;
    const { alpha, beta, radius, target } = this.camera;
    return { aim: { x: target.x, z: target.z }, yaw: -QUARTER_TURN - alpha, pitch: QUARTER_TURN - beta, metresHigh: radius / this.distanceFor(1) };
  }

  lookFrom({ aim, yaw, pitch, metresHigh }: Sight): void {
    this.camera.alpha = -QUARTER_TURN - yaw;
    this.camera.beta = QUARTER_TURN - pitch;
    this.aimAt(aim.x, aim.z);
    this.camera.radius = this.distanceFor(metresHigh);
  }

  render(): void {
    this.scene.render();
    this.play.drawn();
  }

  dispose(): void {
    if (this.shownBoard && this.sight) this.sights?.keep(this.shownBoard, this.sight);
    this.atmosphere.dispose();
    this.blood.dispose();
    this.powderView.dispose();
    this.boardView.dispose();
    this.crowd.dispose();
    this.fighterLight?.dispose();
    this.footPools.dispose();
    this.scene.dispose();
  }

  private showBoard(board: BoardPicture, { props, things }: StageFrame): void {
    // A board in the same place keeps the light and the camera as they are.
    const samePlace = isSamePlace(this.shownBoard, board);
    this.shownBoard = board;
    if (!samePlace) {
      applyMood(this.scene, this.sky, this.moon, board.mood);
      this.frameBoard(board);
      const seen = this.sights?.of(board);
      if (seen) this.lookFrom(seen);
    }
    this.boardPending = true;
    this.boardShown = this.boardView.show({ board, props, things }).then((drawn) => {
      if (!drawn) return;
      this.atmosphere.show(board, this.boardView.glows);
      this.boardPending = false;
      this.casterCount = -1;
    });
  }

  private frameBoard(board: BoardPicture): void {
    const longest = Math.max(board.width, board.depth);
    this.camera.alpha = -QUARTER_TURN;
    this.camera.beta = CAMERA_TILT;
    this.aimAt(board.width / 2, board.depth / 2);
    this.camera.radius = longest * CAMERA_DISTANCE;
    this.camera.upperRadiusLimit = this.distanceFor(mostHigh(board));
    this.camera.maxZ = longest * 6;
  }

  /** How far from its aim the camera stands for its picture to span this many metres there, top to bottom. */
  private distanceFor(metresHigh: number): number {
    return distanceFor(metresHigh, this.camera.fov);
  }

  private castShadows(): void {
    const casters = [...this.boardView.casters, ...this.figures.meshes];
    if (casters.length === this.casterCount) return;
    this.casterCount = casters.length;
    const map = this.shadows.getShadowMap();
    if (map) map.renderList = casters;
    // Materials decide whether they read the shadow map when they compile, so they must look again now the casters changed.
    this.scene.markAllMaterialsAsDirty(Material.LightDirtyFlag);
  }

  private keepCameraOnBoard(): void {
    const board = this.shownBoard;
    if (!board) return;
    const target = this.camera.target;
    const x = Math.min(board.width, Math.max(0, target.x));
    const z = Math.min(board.depth, Math.max(0, target.z));
    if (x !== target.x || z !== target.z || target.y !== 0) this.aimAt(x, z);
  }

  /** Aims the camera at a spot on the ground, keeping its angles and distance. */
  private aimAt(x: number, z: number): void {
    this.camera.setTarget(new Vector3(x, 0, z), false, false, true);
  }

  /** Where a spot over the board is on a canvas of this size; null behind the camera. */
  private onPage(spot: InScene, width: number, height: number): SeenSpot | null {
    const { x, y, z } = this.projected(spot, width, height);
    const ahead = Vector3.TransformCoordinates(engineVector(spot), this.camera.getViewMatrix()).z;
    return z > 0 && z < 1 ? { x, y, perMetre: (height * this.distanceFor(1)) / ahead } : null;
  }

  private projected(spot: InScene, width: number, height: number): Vector3 {
    return Vector3.Project(engineVector(spot), Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(width, height));
  }
}
