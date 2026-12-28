import type { AbstractEngine, AbstractMesh } from "@babylonjs/core";
import { Scene } from "@babylonjs/core";
import type { FighterShown } from "../../../../application/view/battle/battlePicture";
import type { BattleMoment } from "../../../../application/view/battle/battleToShow";
import type { BoardHighlights } from "../../../../application/view/battle/boardHighlights";
import { NOTHING_LIT } from "../../../../application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { Point } from "../../../../domain/battle/point";
import { floorHeight } from "../../../../domain/battle/storeys";
import type { Spot } from "../../../dom/coverings";
import type { Spot as InScene } from "../../../space/vector3";
import type { Sight, SightKeeper } from "../../boardSight";
import { isSamePlace, LEAST_HIGH, mostHigh } from "../../boardSight";
import type { BodyPart, GridStage, Picked, Placed, ScreenSpot, StageFrame } from "../../boardStage";
import { FighterCrowd } from "../../crowd/fighterCrowd";
import type { FighterFigure } from "../../fighterFigure";
import type { ModelUrl } from "../../modelCatalogue";
import type { SeenSpot } from "../../pickOnBoard";
import { onBoard, pickOnBoard } from "../../pickOnBoard";
import type { StoreysInView } from "../../storeysInView";
import { spotAsHigh } from "../../storeysInView";
import { BabylonFigures } from "../babylonFigures";
import { FootPools } from "../footPools";
import { GroundMarksView } from "../groundMarksView";
import type { ReadModel } from "../modelLibrary";
import { ModelLibrary } from "../modelLibrary";
import { SceneryView } from "../sceneryView";
import { over, partAt, StagePlay } from "../stagePlay";
import { flatMarks } from "./flatMarks";
import { PixelBlood } from "./pixelBlood";
import type { PixelCamera } from "./pixelCamera";
import { START_YAW } from "./pixelCamera";
import type { PixelView } from "./pixelCanvas";
import { PixelCanvas } from "./pixelCanvas";
import { faceInPose } from "./pixelFace";
import { NEAREST } from "./pixelLens";
import { PixelPowder } from "./pixelPowder";
import type { PixelBoardFires, PixelBoardGround, PixelSetting } from "./pixelSetting";
import { ringedPools } from "./ringedPools";

/** On a board not seen before: page pixels to a metre at the start, and how far ahead of the middle of the ground the band comes in on the camera aims, in metres. */
const OPENING_DENSITY = 26;
const AHEAD_OF_BAND = 3.25;

/** How a pixel stage shows its boards: what they are set in, how large its art pixels are, and how it sees depth. */
export interface PixelStageLooks extends PixelSetting, PixelView {
  /** Shows a board as these last saw it, if they did: stages that share them show the same view one after another. */
  readonly sights: SightKeeper;
}

/** The battle drawn as pixel art. */
export class PixelStage implements GridStage {
  private readonly scene: Scene;
  private readonly sights: SightKeeper;
  private readonly canvas: PixelCanvas;
  private readonly camera: PixelCamera;
  private readonly ground: PixelBoardGround;
  private readonly marks: GroundMarksView;
  private readonly scenery: SceneryView;
  private readonly crowd: FighterCrowd;
  private readonly figures: BabylonFigures;
  private readonly footPools: FootPools;
  private readonly fires: PixelBoardFires;
  private readonly play: StagePlay;
  private readonly blood: PixelBlood;
  private readonly powderView: PixelPowder;
  private board: BoardPicture | null = null;
  private lastFrame: StageFrame | null = null;
  private space: BoardCells | null = null;
  private sceneryPending = false;
  /** The meshes in the picture have changed though there may be as many. */
  private changed = false;

  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, looks: PixelStageLooks) {
    this.sights = looks.sights;
    this.scene = new Scene(engine);
    this.canvas = new PixelCanvas(this.scene, looks, looks.beyond, looks.sunFor(START_YAW));
    const { camera, materials } = this.canvas;
    this.camera = camera;
    this.ground = looks.ground(this.scene, materials);
    this.marks = new GroundMarksView(this.scene, flatMarks(materials));
    const library = new ModelLibrary(this.scene, read);
    this.scenery = new SceneryView(this.scene, this.canvas.scenery, library, modelUrl);
    this.figures = new BabylonFigures(this.scene, library, this.canvas.fighters);
    this.crowd = new FighterCrowd(this.figures);
    this.footPools = new FootPools(this.scene, ringedPools(materials));
    this.play = new StagePlay({ scene: this.scene, crowd: this.crowd, moving: this.scenery, footPools: this.footPools });
    this.fires = looks.fires(this.scene, materials);
    this.blood = new PixelBlood(this.scene, materials);
    this.powderView = new PixelPowder(this.scene, materials);
  }

  /** What of the board was in view in the last frame. */
  private get storeys(): StoreysInView {
    return this.play.storeys;
  }

  get isReady(): boolean {
    return this.play.isDrawn && this.canvas.isReady;
  }

  expect(figures: readonly FighterFigure[]): void {
    this.play.expect(figures);
  }

  get isExpecting(): boolean {
    return this.play.isExpecting;
  }

  draw(frame: StageFrame): void {
    const { field } = frame;
    this.lastFrame = frame;
    const seconds = this.play.step;
    if (field.board !== this.board) this.showBoard(field.board, frame);
    this.canvas.light.time += seconds;
    this.play.follow(frame, seconds, this.sceneryPending);
    const { storeys } = this;
    this.canvas.isUnderground = storeys.isUnderground;
    this.canvas.place(field.board);
    this.canvas.light.lightNear(this.camera.target, storeys.shows);
    this.fires.draw(this.camera, storeys.shows);
    this.blood.draw(this.play.blood, this.camera);
    this.powderView.draw(this.play.smoke, this.camera);
    const poses = field.fighters.filter(({ at }) => this.play.shows(at)).flatMap((fighter) => this.crowd.poseOf(fighter.id, frame.figureOf(fighter)) ?? []);
    this.canvas.eyes.draw(poses.flatMap((pose) => faceInPose(pose) ?? []), this.camera);
    this.play.makeReady(this.isReady);
  }

  announce(event: BattleMoment): void {
    this.play.announce(event);
  }

  drawCells(space: BoardCells, highlights: BoardHighlights): void {
    if (space !== this.space && this.board) {
      this.space = space;
      this.ground.show(this.board, space, this.lastFrame?.props ?? []);
      this.changed = true;
    }
    this.changed = this.ground.follow(space, this.storeys) || this.changed;
    if (space.isSeamless) this.marks.draw(highlights, this.storeys);
    this.ground.light(space.isSeamless ? NOTHING_LIT : highlights);
  }

  render(): void {
    this.listMeshes();
    this.canvas.render();
    this.play.drawn();
  }

  pick(x: number, y: number, _width: number, height: number, fighters: readonly FighterShown[]): Picked {
    return pickOnBoard({ x, y }, this.storeys.amongFighters(fighters), {
      seenAt: (at, high) => this.onPage(over(at, high), height),
      house: () => this.scenery.houseAt({ x, y }, (corner) => this.onPage(corner, height)),
      things: this.play.things,
      ground: () => this.storeys.met(this.canvas.lookThrough(x, y, height)),
      board: this.board,
    });
  }

  groundPoint(x: number, y: number, _width: number, height: number): Point | null {
    return onBoard(this.storeys.met(this.canvas.lookThrough(x, y, height)), this.board);
  }

  groundAt(x: number, y: number, _width: number, height: number): Point | null {
    return spotAsHigh(this.canvas.lookThrough(x, y, height), floorHeight(this.storeys.level));
  }

  screenSpots(fighters: readonly Placed[], _width: number, height: number, part: BodyPart = "head"): ScreenSpot[] {
    return fighters.map((fighter) => {
      const { x, y } = this.canvas.onPage(partAt(fighter.at, part), height);
      return { fighterId: fighter.id, x, y };
    });
  }

  spotsOver(fighterId: string, _width: number, height: number): readonly Spot[] {
    return this.play.spotsOver(fighterId, (spot) => this.onPage(spot, height));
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
    this.ground.dispose();
    this.marks.dispose();
    this.scenery.dispose();
    this.crowd.dispose();
    this.footPools.dispose();
    this.fires.dispose();
    this.blood.dispose();
    this.powderView.dispose();
    this.canvas.dispose();
    this.scene.dispose();
  }

  private showBoard(board: BoardPicture, frame: StageFrame): void {
    const samePlace = isSamePlace(this.board, board);
    this.board = board;
    this.space = null;
    this.canvas.light.night = board.mood.darkness / 100;
    if (!samePlace) this.lookAt(board);
    this.sceneryPending = true;
    void this.scenery.show({ board, props: frame.props, things: frame.things }, () => {
      this.fires.show(board, frame.props);
      this.canvas.light.shine(this.fires.lamps);
    }).then((drawn) => {
      if (!drawn) return;
      this.sceneryPending = false;
      this.changed = true;
    });
  }

  /** Looks at a board as it was last seen, or else at where the band comes in. */
  private lookAt(board: BoardPicture): void {
    const seen = this.sights.of(board);
    this.camera.startView();
    if (seen) {
      this.lookFrom(seen);
      return;
    }
    this.zoomTo(OPENING_DENSITY, board);
    const first = board.comeInAt;
    this.camera.aimAt(first ? { x: (first.x0 + first.x1) / 2, z: (first.z0 + first.z1) / 2 + AHEAD_OF_BAND } : { x: board.width / 2, z: board.depth / 2 });
  }

  private zoomTo(perMetre: number, board: BoardPicture): void {
    const { pageHeight } = this.canvas;
    this.canvas.perMetre = Math.min(pageHeight / LEAST_HIGH, Math.max(pageHeight / mostHigh(board), perMetre));
  }

  /** Where a spot over the board is on the page. With perspective the camera may stand among the fighters: what is behind it is out of reach. */
  private onPage(spot: InScene, canvasHeight: number): SeenSpot | null {
    const seen = this.canvas.onPage(spot, canvasHeight);
    return seen.depth > NEAREST ? seen : null;
  }

  /** Puts new meshes in the picture: fighters' appear as their models load. */
  private listMeshes(): void {
    const standing: AbstractMesh[] = [...this.scenery.drawn, ...this.figures.meshes];
    const seen = [...this.ground.drawn, ...this.marks.drawn, ...standing, ...this.footPools.drawn, ...this.canvas.eyes.drawn, ...this.fires.drawn, ...this.blood.drawn, ...this.powderView.drawn];
    this.canvas.list(seen, standing, this.changed);
    this.changed = false;
  }
}
