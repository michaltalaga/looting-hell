import { ArcRotateCamera, DirectionalLight, HemisphericLight, Material, Matrix, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { AbstractEngine } from "@babylonjs/core";
import type { Board } from "../../../domain/battle/board";
import type { BattleFighter, BattleFighterId } from "../../../domain/battle/battleState";
import { isStanding } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { Mood, PropDefinition } from "../../../domain/model/battlefield";
import type { Sight, SightKeeper } from "../boardSight";
import { distanceFor, FIELD_OF_VIEW, HIGHEST_PITCH, LEAST_HIGH, LOWEST_PITCH, mostHigh } from "../boardSight";
import type { BoardEvent, BoardStage, Picked, ScreenSpot, StageFrame } from "../boardStage";
import type { ModelUrl } from "../modelCatalogue";
import { BloodView } from "./blood/bloodView";
import { Spatter } from "./blood/spatter";
import { spillOf } from "./blood/spill";
import type { BoardGroundFactory } from "./boardGround";
import { BoardView } from "./boardView";
import { FighterCrowd } from "./fighterCrowd";
import { farBySize } from "./fighterDetail";
import type { FighterLight, FighterLightFactory } from "./fighterLight";
import { Markers } from "./markers";
import { ModelLibrary } from "./modelLibrary";
import type { ReadModel } from "./modelLibrary";
import { applyMood } from "./mood";
import { SheetGround } from "./sheetGround";
import type { FallShow, FallShowFactory } from "./fallShow";
import type { SurfaceLookFactory } from "./surfaceLook";
import type { AtmosphereFactory, BoardAtmosphere } from "./atmosphere/boardAtmosphere";
import type { ArtStyle, StageStyling, StageStylingFactory } from "./artStyle";
import { UNSTYLED } from "./artStyle";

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
const CHEST_HEIGHT = 1;
const HEAD_HEIGHT = 2;

const flatGround: BoardGroundFactory = (scene, look) => new SheetGround(scene, look);

/** Makes the engine that draws on the canvas: WebGL in the browser, a stand-in in tests. */
export type EngineFactory = (canvas: HTMLCanvasElement) => AbstractEngine;

/** How the stage shows things that are only for show: the scenery's look, the ground, fighters falling, and the air over the board. */
export interface StageLooks {
  readonly surfaces: SurfaceLookFactory;
  /** What the board stands on; without it, a flat sheet of ground running on past its edges. */
  readonly ground?: BoardGroundFactory;
  readonly falls: FallShowFactory;
  readonly atmosphere: AtmosphereFactory;
  /** Light for the fighters alone; without it, they have only the board's. */
  readonly fighterLight?: FighterLightFactory;
  /** How a chosen art style is put on the board and the fighters; without it, they stay as made. */
  readonly styling?: StageStylingFactory;
  /** Shows a board as these last saw it, and keeps for them how it was left; without them, every board opens whole. */
  readonly sights?: SightKeeper;
}

/**
 * The 3D battlefield: the board in its mood, the fighters, their markers, a camera that turns, pans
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
  private readonly markers: Markers;
  private readonly falls: FallShow;
  private readonly spatter = new Spatter();
  private readonly blood: BloodView;
  private readonly atmosphere: BoardAtmosphere;
  private readonly fighterLight: FighterLight | undefined;
  private readonly styling: StageStyling;
  private readonly sights: SightKeeper | null;
  private shownBoard: Board | null = null;
  private lastFrame: StageFrame | null = null;
  private shownMood: Mood | null = null;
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
    this.camera.wheelDeltaPercentage = 0.01;
    this.camera.panningSensibility = 60;
    this.camera.mapPanning = true;
    this.camera.minZ = 0.3;
    // The screen moves the camera with keys of its own; the mouse turns it (left drag), pans it (right drag) and zooms (wheel).
    this.camera.inputs.removeByType("ArcRotateCameraKeyboardMoveInput");
    this.camera.attachControl();
    this.sky = new HemisphericLight("sky", new Vector3(0, 1, 0), this.scene);
    this.moon = new DirectionalLight("moon", MOON_DIRECTION.normalizeToNew(), this.scene);
    this.moon.position = new Vector3(0, 30, 0);
    this.shadows = new ShadowGenerator(SHADOW_MAP_SIZE, this.moon);
    this.shadows.usePercentageCloserFiltering = true;
    const library = new ModelLibrary(this.scene, read);
    const surfaces = looks.surfaces(this.scene);
    const ground = (looks.ground ?? flatGround)(this.scene, surfaces);
    this.boardView = new BoardView(this.scene, ground, surfaces, library, modelUrl);
    this.fighterLight = looks.fighterLight?.(this.scene, this.camera);
    this.crowd = new FighterCrowd(this.scene, library, farBySize(this.camera, engine), this.fighterLight);
    this.markers = new Markers(this.scene);
    this.falls = looks.falls(this.scene, this.crowd);
    this.blood = new BloodView(this.scene);
    this.atmosphere = looks.atmosphere({ scene: this.scene, camera: this.camera, moon: this.moon });
    this.styling = (looks.styling ?? UNSTYLED)(this.scene);
  }

  /** Resolves once the board last asked for is drawn. */
  get ready(): Promise<void> {
    return this.boardShown;
  }

  /** Whether the board and every fighter's models are drawn, with nothing still loading. */
  get isReady(): boolean {
    return this.shownBoard !== null && !this.boardPending && !this.crowd.loading;
  }

  draw(frame: StageFrame): void {
    this.lastFrame = frame;
    const seconds = Math.min(this.scene.getEngine().getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
    if (frame.state.board !== this.shownBoard) this.showBoard(frame.state.board, frame.props);
    this.falls.update(frame.state, frame.figureOf);
    this.crowd.draw(frame.state.fighters, frame.figureOf, frame.state.clock);
    this.markers.draw(frame.state.fighters, frame.chosen, frame.sideIndex);
    this.spatter.step(seconds, frame.state.board);
    this.blood.draw(this.spatter);
    this.keepCameraOnBoard();
    this.castShadows();
    this.atmosphere.update(seconds);
  }

  /** A blow that wounds spills blood; a bomb bursts, and throws the fighters it felled. */
  announce(event: BoardEvent): void {
    if (event.type === "bombed") this.falls.blast(event.at);
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => this.crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
  }

  /** Draws the board and the fighters in this art style from now on. */
  useStyle(style: ArtStyle): void {
    this.styling.use(style);
  }

  /** The fighter a click at these canvas pixels landed on, or else the spot on the board, or nothing. */
  pick(x: number, y: number, width: number, height: number, fighters: readonly BattleFighter[]): Picked {
    let nearest: { id: BattleFighterId; distance: number } | null = null;
    for (const fighter of fighters.filter(isStanding)) {
      const spot = this.project(fighter.at, CHEST_HEIGHT, width, height);
      const distance = Math.hypot(spot.x - x, spot.y - y);
      if (distance <= PICK_RADIUS && (!nearest || distance < nearest.distance)) nearest = { id: fighter.id, distance };
    }
    if (nearest) return { fighterId: nearest.id };
    const ground = this.groundPoint(x, y, width, height);
    return ground ? { ground } : null;
  }

  /** The spot on the board under these canvas pixels, or null off the board. */
  groundPoint(x: number, y: number, width: number, height: number): Point | null {
    const ground = this.groundAt(x, y, width, height);
    const board = this.shownBoard;
    if (!ground || !board || ground.x < 0 || ground.z < 0 || ground.x > board.width || ground.z > board.depth) return null;
    return ground;
  }

  /** How the board looks now: its own mood, or one set since. */
  get mood(): Mood | null {
    return this.shownMood;
  }

  /** Lights the board in another mood until the next board. */
  setMood(mood: Mood): void {
    this.shownMood = mood;
    applyMood(this.scene, this.sky, this.moon, mood);
  }

  /** The camera's field of view, top to bottom, in radians. */
  get fieldOfView(): number {
    return this.camera.fov;
  }

  set fieldOfView(radians: number) {
    this.camera.fov = radians;
  }

  /** Looks straight down on the middle of the board. */
  viewFromAbove(): void {
    this.camera.beta = LOWEST_TILT;
  }

  /** Back to where the camera starts on this board. */
  resetView(): void {
    if (this.shownBoard) this.frameBoard(this.shownBoard);
  }

  /** Where these fighters' heads are on a canvas of this size. */
  screenSpots(fighters: readonly BattleFighter[], width: number, height: number): ScreenSpot[] {
    return fighters.map((fighter) => ({ fighterId: fighter.id, ...this.project(fighter.at, HEAD_HEIGHT, width, height) }));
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

  render(): void {
    this.scene.render();
  }

  dispose(): void {
    if (this.shownBoard) this.sights?.keep(this.shownBoard, this.sight);
    this.styling.dispose();
    this.atmosphere.dispose();
    this.falls.dispose();
    this.blood.dispose();
    this.boardView.dispose();
    this.crowd.dispose();
    this.fighterLight?.dispose();
    this.markers.dispose();
    this.scene.dispose();
  }

  private showBoard(board: Board, props: readonly PropDefinition[]): void {
    // Another board of the same terrain, or this one changed (a prop set down or taken away), keeps the light and the camera as they are.
    const sameTerrain = this.shownBoard?.terrainId === board.terrainId && this.shownBoard.width === board.width && this.shownBoard.depth === board.depth;
    this.shownBoard = board;
    if (!sameTerrain) {
      this.setMood(board.mood);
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

  /** How the camera looks at the board now. */
  private get sight(): Sight {
    const { alpha, beta, radius, target } = this.camera;
    return { aim: { x: target.x, z: target.z }, yaw: -QUARTER_TURN - alpha, pitch: QUARTER_TURN - beta, metresHigh: radius / this.distanceFor(1) };
  }

  private lookFrom({ aim, yaw, pitch, metresHigh }: Sight): void {
    this.camera.alpha = -QUARTER_TURN - yaw;
    this.camera.beta = QUARTER_TURN - pitch;
    this.aimAt(aim.x, aim.z);
    this.camera.radius = this.distanceFor(metresHigh);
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
    // What casts a shadow stands on the board: new fighters' and scenery's materials and meshes take the style.
    this.styling.refresh(casters);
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
    const spot = Vector3.Project(new Vector3(at.x, height, at.z), Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(width, canvasHeight));
    return { x: spot.x, y: spot.y };
  }

  private groundAt(x: number, y: number, width: number, height: number): Point | null {
    const view = this.camera.getViewMatrix();
    const projection = this.camera.getProjectionMatrix();
    const near = Vector3.Unproject(new Vector3(x, y, 0), width, height, Matrix.Identity(), view, projection);
    const far = Vector3.Unproject(new Vector3(x, y, 1), width, height, Matrix.Identity(), view, projection);
    const direction = far.subtract(near);
    if (direction.y >= 0) return null;
    const along = -near.y / direction.y;
    return { x: near.x + direction.x * along, z: near.z + direction.z * along };
  }
}
