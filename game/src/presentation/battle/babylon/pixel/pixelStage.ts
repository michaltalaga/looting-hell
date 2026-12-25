import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalBattle";
import type { Board } from "../../../../domain/battle/board";
import type { BattleFighter, BattleFighterId } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { GridSpace } from "../../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../../domain/battle/point";
import type { TacticalSessionEvent } from "../../../../domain/battle/tacticalEvents";
import type { Sight, SightKeeper } from "../../boardSight";
import { isSamePlace, LEAST_HIGH, mostHigh } from "../../boardSight";
import type { GridStage, Picked, ScreenSpot, StageFrame } from "../../boardStage";
import type { FighterFigure } from "../../fighterFigure";
import type { ModelUrl } from "../../modelCatalogue";
import { Spatter } from "../blood/spatter";
import { spillOf } from "../blood/spill";
import { drawnWhole } from "../drawnWhole";
import { FighterCrowd } from "../fighterCrowd";
import type { ReadModel } from "../modelLibrary";
import { ModelLibrary } from "../modelLibrary";
import { SceneryView } from "../sceneryView";
import { HELL_BEYOND } from "./pixelBeyond";
import { PixelBlood } from "./pixelBlood";
import type { PixelCamera } from "./pixelCamera";
import { steerByMouse } from "./pixelCameraControls";
import type { PageSpot, PixelView } from "./pixelCanvas";
import { PixelCanvas } from "./pixelCanvas";
import { faceInPose } from "./pixelFace";
import { PixelFires } from "./pixelFires";
import { PixelGround } from "./pixelGround";
import { NEAREST } from "./pixelLens";
import { PixelMarks } from "./pixelMarks";

/** On a board not seen before: page pixels to a metre at the start, and how far ahead of the middle of the player's set-up zone the camera aims, in metres. */
const OPENING_DENSITY = 26;
const AHEAD_OF_ZONE = 3.25;
/** Radians the camera turns for each page pixel dragged. */
const DRAG_TURN = 0.006;
/** How far from a fighter's chest a click may land and still pick it, in metres on the picture, and where chest and head are. */
const PICK_REACH = 0.55;
const CHEST_HEIGHT = 0.9;
const HEAD_HEIGHT = 2.05;
/** A chosen fighter nearer the picture's edge than this share of it brings the camera along. */
const EDGE_SHARE = 0.16;
/** A frame never moves things on by more than this, in seconds, however long it took. */
const LONGEST_STEP = 0.1;
const MS_PER_SECOND = 1000;

/** The battle on the hex board drawn as pixel art. */
export class PixelStage implements GridStage {
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly sights: SightKeeper;
  private readonly canvas: PixelCanvas;
  private readonly camera: PixelCamera;
  private readonly ground: PixelGround;
  private readonly scenery: SceneryView;
  private readonly crowd: FighterCrowd;
  private readonly marks: PixelMarks;
  private readonly fires: PixelFires;
  private readonly spatter = new Spatter();
  private readonly blood: PixelBlood;
  private readonly letGo: () => void;
  private board: Board | null = null;
  private lastFrame: StageFrame | null = null;
  private space: GridSpace | null = null;
  private sceneryPending = false;
  private loaded = false;
  /** Everything has loaded and is in the last picture drawn. */
  private whole = false;
  /** The meshes in the picture have changed though there may be as many. */
  private changed = false;
  private followed: BattleFighterId | null = null;
  private expected: readonly FighterFigure[] = [];

  /** Shows a board as `sights` last saw it, if it did: stages that share them show the same view one after another. */
  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, view: PixelView, sights: SightKeeper) {
    this.engine = engine;
    this.sights = sights;
    this.scene = new Scene(engine);
    this.canvas = new PixelCanvas(this.scene, view, HELL_BEYOND);
    const { camera, materials } = this.canvas;
    this.camera = camera;
    this.ground = new PixelGround(this.scene, materials);
    const library = new ModelLibrary(this.scene, read);
    this.scenery = new SceneryView(this.scene, this.canvas.scenery, library, modelUrl);
    this.crowd = new FighterCrowd(this.scene, library, () => false, this.canvas.fighters);
    this.marks = new PixelMarks(this.scene, materials);
    this.fires = new PixelFires(this.scene, materials);
    this.blood = new PixelBlood(this.scene, materials);
    this.letGo = steerByMouse(engine.getRenderingCanvas() as HTMLCanvasElement, {
      turnBy: (right, down) => {
        this.turn(-right * DRAG_TURN);
        this.camera.pitch += down * DRAG_TURN;
      },
      pushBy: (right, down) => this.pan(-right / this.canvas.perMetre, down / this.canvas.perMetre / Math.sin(this.camera.pitch)),
      zoomBy: (steps) => this.zoom(steps),
    });
  }

  get isReady(): boolean {
    return this.loaded && this.whole && this.canvas.isReady;
  }

  expect(figures: readonly FighterFigure[]): void {
    this.expected = figures;
  }

  get isExpecting(): boolean {
    return this.expected.some((figure) => this.crowd.lacks(figure));
  }

  draw(frame: StageFrame): void {
    const { state } = frame;
    this.lastFrame = frame;
    const seconds = Math.min(this.engine.getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
    if (state.board !== this.board) this.showBoard(state.board, frame);
    this.canvas.light.time += seconds;
    this.crowd.draw(state.fighters, frame.figureOf, state.clock);
    this.marks.draw(state.fighters, frame.sideIndex);
    this.follow(state.fighters, frame.chosen);
    this.placeCamera(state.board, seconds);
    this.canvas.light.follow(this.camera.yaw, this.camera.target);
    this.fires.draw(this.camera);
    this.spatter.step(seconds, state.board);
    this.blood.draw(this.spatter, this.camera);
    const poses = state.fighters.flatMap((fighter) => this.crowd.poseOf(fighter.id, frame.figureOf(fighter)) ?? []);
    this.canvas.eyes.draw(poses.flatMap((pose) => faceInPose(pose) ?? []), this.camera);
    this.loaded = !this.sceneryPending && !this.crowd.loading;
    // The board comes first: what is expected would hold up its models.
    this.crowd.makeReady(this.sceneryPending ? [] : this.expected, !this.isReady);
  }

  announce(event: TacticalSessionEvent): void {
    this.crowd.announce(event);
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => this.crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
    if (event.type === "wentBack") this.spatter.clean();
  }

  drawCells(space: GridSpace, highlights: TacticalHighlights): void {
    if (space !== this.space && this.board) {
      this.space = space;
      this.ground.show(this.board, space, this.lastFrame?.props ?? []);
      this.changed = true;
    }
    this.ground.light(highlights);
  }

  render(): void {
    this.listMeshes();
    this.canvas.render();
    // Asking after every mesh takes long, so it is asked only until all are there.
    this.whole = this.loaded && (this.whole || drawnWhole(this.scene));
  }

  pick(x: number, y: number, width: number, height: number, fighters: readonly BattleFighter[]): Picked {
    let nearest: { id: BattleFighterId; distance: number } | null = null;
    for (const fighter of fighters.filter(isStanding)) {
      const spot = this.onPage(fighter.at, CHEST_HEIGHT, height);
      const distance = Math.hypot(spot.x - x, spot.y - y);
      // With perspective the camera may stand among the fighters: those behind it are out of reach.
      if (spot.depth > NEAREST && distance <= PICK_REACH * spot.perMetre && (!nearest || distance < nearest.distance)) nearest = { id: fighter.id, distance };
    }
    if (nearest) return { fighterId: nearest.id };
    const ground = this.groundPoint(x, y, width, height);
    return ground ? { ground } : null;
  }

  groundPoint(x: number, y: number, _width: number, height: number): Point | null {
    const at = this.canvas.groundAt(x, y, height);
    const board = this.board;
    return board && at && at.x >= 0 && at.z >= 0 && at.x <= board.width && at.z <= board.depth ? at : null;
  }

  screenSpots(fighters: readonly BattleFighter[], _width: number, height: number): ScreenSpot[] {
    return fighters.map((fighter) => {
      const { x, y } = this.onPage(fighter.at, HEAD_HEIGHT, height);
      return { fighterId: fighter.id, x, y };
    });
  }

  pan(right: number, forward: number): void {
    if (right !== 0 || forward !== 0) this.camera.pan(right, forward);
  }

  turn(radians: number): void {
    this.camera.yaw -= radians;
  }

  zoom(steps: number): void {
    if (this.board && this.canvas.perMetre > 0) this.zoomTo(this.canvas.perMetre * Math.exp(steps), this.board);
  }

  get sight(): Sight | null {
    if (!this.board || this.canvas.perMetre <= 0) return null;
    return { aim: this.camera.target, yaw: this.camera.yaw, pitch: this.camera.pitch, metresHigh: this.canvas.pageHeight / this.canvas.perMetre };
  }

  lookFrom({ aim, yaw, pitch, metresHigh }: Sight): void {
    if (!this.board) return;
    this.zoomTo(this.canvas.pageHeight / metresHigh, this.board);
    this.camera.yaw = yaw;
    this.camera.pitch = pitch;
    this.camera.aimAt(aim);
  }

  dispose(): void {
    if (this.board && this.sight) this.sights.keep(this.board, this.sight);
    this.letGo();
    this.ground.dispose();
    this.scenery.dispose();
    this.crowd.dispose();
    this.marks.dispose();
    this.fires.dispose();
    this.blood.dispose();
    this.canvas.dispose();
    this.scene.dispose();
  }

  private showBoard(board: Board, frame: StageFrame): void {
    const samePlace = isSamePlace(this.board, board);
    this.board = board;
    this.space = null;
    this.canvas.light.night = board.mood.darkness / 100;
    if (!samePlace) this.lookAt(board);
    // Whoever is chosen already doesn't move the view it opens with.
    [this.followed = null] = frame.chosen;
    this.sceneryPending = true;
    void this.scenery.show(board, frame.props, () => {
      this.fires.show(board, frame.props);
      this.canvas.light.shine(this.fires.lamps);
    }).then((drawn) => {
      if (!drawn) return;
      this.sceneryPending = false;
      this.changed = true;
    });
  }

  /** Looks at a board as it was last seen, or else at where the player sets up. */
  private lookAt(board: Board): void {
    const seen = this.sights.of(board);
    this.camera.startView();
    if (seen) {
      this.lookFrom(seen);
      return;
    }
    this.zoomTo(OPENING_DENSITY, board);
    const [first] = board.deployment;
    this.camera.aimAt(first ? { x: (first.x0 + first.x1) / 2, z: (first.z0 + first.z1) / 2 + AHEAD_OF_ZONE } : { x: board.width / 2, z: board.depth / 2 });
  }

  private placeCamera(board: Board, seconds: number): void {
    this.canvas.place(board, seconds);
    this.ground.pointsAcross = this.canvas.across;
    this.marks.pointsAcross = this.canvas.across;
  }

  private zoomTo(perMetre: number, board: Board): void {
    const { pageHeight } = this.canvas;
    this.canvas.perMetre = Math.min(pageHeight / LEAST_HIGH, Math.max(pageHeight / mostHigh(board), perMetre));
  }

  /** Brings a fighter chosen since into view, when they stand near the picture's edge or past it. */
  private follow(fighters: readonly BattleFighter[], chosen: ReadonlySet<BattleFighterId>): void {
    const [id = null] = chosen;
    if (id === this.followed) return;
    this.followed = id;
    const fighter = fighters.find((each) => each.id === id);
    if (!fighter) return;
    const scale = this.engine.getHardwareScalingLevel();
    const [width, height] = [this.engine.getRenderWidth() * scale, this.engine.getRenderHeight() * scale];
    const spot = this.onPage(fighter.at, CHEST_HEIGHT, height);
    const within = (place: number, whole: number) => place > whole * EDGE_SHARE && place < whole * (1 - EDGE_SHARE);
    if (!within(spot.x, width) || !within(spot.y, height)) this.camera.glideTo(fighter.at);
  }

  /** A spot this high over the board, on the page. */
  private onPage(at: Point, height: number, canvasHeight: number): PageSpot {
    return this.canvas.onPage(new Vector3(at.x, height, at.z), canvasHeight);
  }

  /** Puts new meshes in the picture: fighters' appear as their models load. */
  private listMeshes(): void {
    const standing: AbstractMesh[] = [...this.scenery.drawn, ...this.crowd.casters];
    const seen = [...this.ground.drawn, ...standing, ...this.marks.drawn, ...this.canvas.eyes.drawn, ...this.fires.drawn, ...this.blood.drawn];
    this.canvas.list(seen, standing, this.changed);
    this.changed = false;
  }
}
