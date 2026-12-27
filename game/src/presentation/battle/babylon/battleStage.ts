import { ArcRotateCamera, DirectionalLight, HemisphericLight, Material, Matrix, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import { heightOf } from "../../../domain/battle/point";
import { floorHeight } from "../../../domain/battle/storeys";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { Spot } from "../../dom/coverings";
import type { Sight, SightKeeper } from "../boardSight";
import { distanceFor, FIELD_OF_VIEW, HIGHEST_PITCH, isSamePlace, LEAST_HIGH, LOWEST_PITCH, mostHigh, spotOnBoard } from "../boardSight";
import type { BoardStage, BodyPart, Picked, ScreenSpot, StageFrame } from "../boardStage";
import type { FighterFigure } from "../fighterFigure";
import { FootLights } from "../footLight";
import type { ModelUrl } from "../modelCatalogue";
import type { Look, StoreysInView } from "../storeysInView";
import { GROUND_IN_VIEW, spotAsHigh } from "../storeysInView";
import { BloodView } from "./blood/bloodView";
import { Spatter } from "./blood/spatter";
import { spillOf } from "./blood/spill";
import type { BoardGroundFactory } from "./boardGround";
import { BoardView } from "./boardView";
import { drawnWhole } from "./drawnWhole";
import { FighterCrowd, pointsOver } from "./fighterCrowd";
import { farBySize } from "./fighterDetail";
import type { FighterLight, FighterLightFactory } from "./fighterLight";
import { FootPools } from "./footPools";
import { ModelLibrary } from "./modelLibrary";
import type { ReadModel } from "./modelLibrary";
import { housesSeen } from "./houseParts";
import { applyMood, showSky } from "./mood";
import { Powder } from "./shots/powder";
import { PowderView } from "./shots/powderView";
import type { SurfaceLookFactory } from "./surfaceLook";
import type { AtmosphereFactory, BoardAtmosphere } from "./atmosphere/boardAtmosphere";

const SHADOW_MAP_SIZE = 2048;
/** The way moonlight travels: from high in the north, toward the camera as it first looks up the board. */
const MOON_DIRECTION = new Vector3(0.35, -0.42, -0.84);
/** Things that flicker and drift never move on by more than this, in seconds, however long a frame took. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;
const QUARTER_TURN = Math.PI / 2;
/** The camera's angle from straight overhead at the start, in radians, and how low and high it may go. */
const CAMERA_TILT = 0.8;
const LOWEST_TILT = QUARTER_TURN - HIGHEST_PITCH;
const HIGHEST_TILT = QUARTER_TURN - LOWEST_PITCH;
/** How far back the camera starts, in board lengths: far enough to see both sides' set-up strips. */
const CAMERA_DISTANCE = 1.15;
/** How far from a fighter's feet a click may land and still pick it, in pixels, measured at its chest. */
const PICK_RADIUS = 30;
const HEIGHTS: Readonly<Record<BodyPart, number>> = { chest: 1, head: 2 };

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
  private readonly sky: HemisphericLight;
  private readonly moon: DirectionalLight;
  private readonly shadows: ShadowGenerator;
  private readonly boardView: BoardView;
  private readonly footLights = new FootLights();
  private readonly footPools: FootPools;
  private readonly spatter = new Spatter();
  private readonly blood: BloodView;
  private readonly powder = new Powder();
  private readonly powderView: PowderView;
  private readonly atmosphere: BoardAtmosphere;
  private readonly fighterLight: FighterLight | undefined;
  private readonly sights: SightKeeper | null;
  private shownBoard: Board | null = null;
  private lastFrame: StageFrame | null = null;
  private boardShown: Promise<void> = Promise.resolve();
  private boardPending = false;
  private loaded = false;
  private whole = false;
  private casterCount = -1;
  private expected: readonly FighterFigure[] = [];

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
    this.crowd = new FighterCrowd(this.scene, library, farBySize(this.camera, engine), this.fighterLight);
    this.footPools = new FootPools(this.scene);
    this.blood = new BloodView(this.scene);
    this.powderView = new PowderView(this.scene);
    this.atmosphere = looks.atmosphere({ scene: this.scene, camera: this.camera, moon: this.moon });
  }

  /** What of the board was in view in the last frame. */
  protected get storeys(): StoreysInView {
    return this.lastFrame?.storeys ?? GROUND_IN_VIEW;
  }

  /** Resolves once the board last asked for is drawn. */
  get ready(): Promise<void> {
    return this.boardShown;
  }

  /** Whether the board and every fighter's models are in the last picture drawn, with nothing still loading. */
  get isReady(): boolean {
    return this.loaded && this.whole;
  }

  expect(figures: readonly FighterFigure[]): void {
    this.expected = figures;
  }

  get isExpecting(): boolean {
    return this.expected.some((figure) => this.crowd.lacks(figure));
  }

  draw(frame: StageFrame): void {
    this.lastFrame = frame;
    const seconds = Math.min(this.scene.getEngine().getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
    if (frame.state.board !== this.shownBoard) this.showBoard(frame.state.board, frame.props);
    this.boardView.follow(housesSeen(frame), seconds);
    const { storeys } = this;
    this.crowd.draw(frame.state.fighters, frame.figureOf, frame.state.clock, { ...frame.state, shows: storeys.shows });
    this.footPools.draw(this.footLights.follow(frame, seconds));
    this.spatter.step(seconds, frame.state.board);
    this.blood.draw({ flying: storeys.among(this.spatter.flying), lying: storeys.among(this.spatter.lying) });
    this.powder.step(seconds);
    this.powder.fire(this.crowd.loosed);
    this.keepCameraOnBoard();
    this.powderView.draw([...this.powder.puffs, ...this.crowd.wakes(frame.state.clock)].filter(({ at }) => storeys.shows(at)), this.camera);
    this.castShadows();
    this.atmosphere.update(seconds, storeys.isUnderground);
    showSky(this.scene, frame.state.board.mood, storeys.isUnderground);
    this.loaded = !this.boardPending && !this.crowd.loading;
    // The board comes first: what is expected would hold up its models.
    this.crowd.makeReady(this.boardPending ? [] : this.expected, !this.isReady);
  }

  /** A blow that wounds spills blood, and whoever it wounds reels. */
  announce(event: TacticalSessionEvent): void {
    this.crowd.announce(event);
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => this.crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
    if (event.type !== "wentBack") return;
    this.spatter.clean();
    this.powder.clear();
  }

  /** The fighter a click at these canvas pixels landed on, or else the door, or the spot on the board or under a roof, or nothing. */
  pick(x: number, y: number, width: number, height: number, fighters: readonly BattleFighter[]): Picked {
    let nearest: { id: BattleFighterId; distance: number } | null = null;
    for (const fighter of this.storeys.amongFighters(fighters).filter(isStanding)) {
      const spot = this.project(fighter.at, HEIGHTS.chest, width, height);
      const distance = Math.hypot(spot.x - x, spot.y - y);
      if (distance <= PICK_RADIUS && (!nearest || distance < nearest.distance)) nearest = { id: fighter.id, distance };
    }
    if (nearest) return { fighterId: nearest.id };
    const onHouse = this.boardView.houseAt({ x, y }, (spot) => this.onPage(spot, width, height));
    if (onHouse) return onHouse;
    const ground = this.groundPoint(x, y, width, height);
    return ground ? { ground } : null;
  }

  groundPoint(x: number, y: number, width: number, height: number): Point | null {
    return this.shownBoard && spotOnBoard(this.shownBoard, this.storeys.met(this.lookThrough(x, y, width, height)));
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
  screenSpots(fighters: readonly BattleFighter[], width: number, height: number, part: BodyPart = "head"): ScreenSpot[] {
    return fighters.map((fighter) => ({ fighterId: fighter.id, ...this.project(fighter.at, HEIGHTS[part], width, height) }));
  }

  spotsOver(fighterId: BattleFighterId, width: number, height: number): readonly Spot[] {
    return pointsOver(this.crowd, fighterId, this.lastFrame).flatMap((point) => this.onPage(point, width, height) ?? []);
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
    // Asking after every mesh takes long, so it is asked only until all are there.
    this.whole = this.loaded && (this.whole || drawnWhole(this.scene));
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

  private showBoard(board: Board, props: readonly PropDefinition[]): void {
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
    this.boardShown = this.boardView.show(board, props).then((drawn) => {
      if (!drawn) return;
      this.atmosphere.show(board, this.boardView.glows);
      this.boardPending = false;
      this.casterCount = -1;
    });
  }

  private frameBoard(board: Board): void {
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
    const casters = [...this.boardView.casters, ...this.crowd.casters];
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

  private project(at: Point, height: number, width: number, canvasHeight: number): { x: number; y: number } {
    const { x, y } = this.projected(new Vector3(at.x, heightOf(at) + height, at.z), width, canvasHeight);
    return { x, y };
  }

  /** Where a spot over the board is on a canvas of this size; null behind the camera. */
  private onPage(spot: Vector3, width: number, height: number): { x: number; y: number } | null {
    const { x, y, z } = this.projected(spot, width, height);
    return z > 0 && z < 1 ? { x, y } : null;
  }

  private projected(spot: Vector3, width: number, height: number): Vector3 {
    return Vector3.Project(spot, Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(width, height));
  }
}
