import { Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalBattle";
import type { Board } from "../../../../domain/battle/board";
import type { BattleFighter, BattleFighterId } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { GridSpace } from "../../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../../domain/battle/point";
import { heightOf } from "../../../../domain/battle/point";
import { floorHeight } from "../../../../domain/battle/storeys";
import type { TacticalSessionEvent } from "../../../../domain/battle/tacticalEvents";
import type { Spot } from "../../../dom/coverings";
import type { Sight, SightKeeper } from "../../boardSight";
import { isSamePlace, LEAST_HIGH, mostHigh, spotOnBoard } from "../../boardSight";
import type { BodyPart, GridStage, Picked, ScreenSpot, StageFrame } from "../../boardStage";
import type { FighterFigure } from "../../fighterFigure";
import { FootLights } from "../../footLight";
import type { ModelUrl } from "../../modelCatalogue";
import type { StoreysInView } from "../../storeysInView";
import { GROUND_IN_VIEW, spotAsHigh } from "../../storeysInView";
import { Spatter } from "../blood/spatter";
import { spillOf } from "../blood/spill";
import { drawnWhole } from "../drawnWhole";
import { FighterCrowd, pointsOver } from "../fighterCrowd";
import { housesSeen } from "../houseParts";
import type { ReadModel } from "../modelLibrary";
import { ModelLibrary } from "../modelLibrary";
import { SceneryView } from "../sceneryView";
import { Powder } from "../shots/powder";
import { HELL_BEYOND } from "./pixelBeyond";
import { PixelBlood } from "./pixelBlood";
import type { PixelCamera } from "./pixelCamera";
import { START_YAW } from "./pixelCamera";
import type { PageSpot, PixelView } from "./pixelCanvas";
import { PixelCanvas } from "./pixelCanvas";
import { faceInPose } from "./pixelFace";
import { PixelFires } from "./pixelFires";
import { PixelFootPools } from "./pixelFootPools";
import { PixelGround } from "./pixelGround";
import { NEAREST } from "./pixelLens";
import { sunFor } from "./pixelLight";
import { PixelPowder } from "./pixelPowder";

/** On a board not seen before: page pixels to a metre at the start, and how far ahead of the middle of the ground the band comes in on the camera aims, in metres. */
const OPENING_DENSITY = 26;
const AHEAD_OF_BAND = 3.25;
/** How far from a fighter's chest a click may land and still pick it, in metres on the picture, and where chest and head are. */
const PICK_REACH = 0.55;
const HEIGHTS: Readonly<Record<BodyPart, number>> = { chest: 0.9, head: 2.05 };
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
  private readonly footLights = new FootLights();
  private readonly footPools: PixelFootPools;
  private readonly fires: PixelFires;
  private readonly spatter = new Spatter();
  private readonly blood: PixelBlood;
  private readonly powder = new Powder();
  private readonly powderView: PixelPowder;
  private board: Board | null = null;
  private lastFrame: StageFrame | null = null;
  private space: GridSpace | null = null;
  private sceneryPending = false;
  private loaded = false;
  /** Everything has loaded and is in the last picture drawn. */
  private whole = false;
  /** The meshes in the picture have changed though there may be as many. */
  private changed = false;
  private expected: readonly FighterFigure[] = [];

  /** Shows a board as `sights` last saw it, if it did: stages that share them show the same view one after another. */
  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, view: PixelView, sights: SightKeeper) {
    this.engine = engine;
    this.sights = sights;
    this.scene = new Scene(engine);
    this.canvas = new PixelCanvas(this.scene, view, HELL_BEYOND, sunFor(START_YAW));
    const { camera, materials } = this.canvas;
    this.camera = camera;
    this.ground = new PixelGround(this.scene, materials);
    const library = new ModelLibrary(this.scene, read);
    this.scenery = new SceneryView(this.scene, this.canvas.scenery, library, modelUrl);
    this.crowd = new FighterCrowd(this.scene, library, () => false, this.canvas.fighters);
    this.footPools = new PixelFootPools(this.scene, materials);
    this.fires = new PixelFires(this.scene, materials);
    this.blood = new PixelBlood(this.scene, materials);
    this.powderView = new PixelPowder(this.scene, materials);
  }

  /** What of the board was in view in the last frame. */
  private get storeys(): StoreysInView {
    return this.lastFrame?.storeys ?? GROUND_IN_VIEW;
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
    const { storeys } = this;
    this.canvas.light.time += seconds;
    this.canvas.isUnderground = storeys.isUnderground;
    this.scenery.follow(housesSeen(frame), seconds);
    this.crowd.draw(state.fighters, frame.figureOf, state.clock, { ...state, shows: storeys.shows });
    this.footPools.draw(this.footLights.follow(frame, seconds));
    this.canvas.place(state.board);
    this.canvas.light.lightNear(this.camera.target, storeys.shows);
    this.fires.draw(this.camera, storeys.shows);
    this.spatter.step(seconds, state.board);
    this.blood.draw({ flying: storeys.among(this.spatter.flying), lying: storeys.among(this.spatter.lying) }, this.camera);
    this.powder.step(seconds);
    this.powder.fire(this.crowd.loosed);
    this.powderView.draw([...this.powder.puffs, ...this.crowd.wakes(state.clock)].filter(({ at }) => storeys.shows(at)), this.camera);
    const poses = storeys.amongFighters(state.fighters).flatMap((fighter) => this.crowd.poseOf(fighter.id, frame.figureOf(fighter)) ?? []);
    this.canvas.eyes.draw(poses.flatMap((pose) => faceInPose(pose) ?? []), this.camera);
    this.loaded = !this.sceneryPending && !this.crowd.loading;
    // The board comes first: what is expected would hold up its models.
    this.crowd.makeReady(this.sceneryPending ? [] : this.expected, !this.isReady);
  }

  announce(event: TacticalSessionEvent): void {
    this.crowd.announce(event);
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => this.crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
    if (event.type !== "wentBack") return;
    this.spatter.clean();
    this.powder.clear();
  }

  drawCells(space: GridSpace, highlights: TacticalHighlights): void {
    if (space !== this.space && this.board) {
      this.space = space;
      this.ground.show(this.board, space, this.lastFrame?.props ?? []);
      this.changed = true;
    }
    this.changed = this.ground.follow(space, this.storeys) || this.changed;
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
    for (const fighter of this.storeys.amongFighters(fighters).filter(isStanding)) {
      const spot = this.onPage(fighter.at, HEIGHTS.chest, height);
      const distance = Math.hypot(spot.x - x, spot.y - y);
      // With perspective the camera may stand among the fighters: those behind it are out of reach.
      if (spot.depth > NEAREST && distance <= PICK_REACH * spot.perMetre && (!nearest || distance < nearest.distance)) nearest = { id: fighter.id, distance };
    }
    if (nearest) return { fighterId: nearest.id };
    const onHouse = this.scenery.houseAt({ x, y }, (corner) => {
      const spot = this.canvas.onPage(corner, height);
      return spot.depth > NEAREST ? spot : null;
    });
    if (onHouse) return onHouse;
    const ground = this.groundPoint(x, y, width, height);
    return ground ? { ground } : null;
  }

  groundPoint(x: number, y: number, _width: number, height: number): Point | null {
    return this.board && spotOnBoard(this.board, this.storeys.met(this.canvas.lookThrough(x, y, height)));
  }

  groundAt(x: number, y: number, _width: number, height: number): Point | null {
    return spotAsHigh(this.canvas.lookThrough(x, y, height), floorHeight(this.storeys.level));
  }

  screenSpots(fighters: readonly BattleFighter[], _width: number, height: number, part: BodyPart = "head"): ScreenSpot[] {
    return fighters.map((fighter) => {
      const { x, y } = this.onPage(fighter.at, HEIGHTS[part], height);
      return { fighterId: fighter.id, x, y };
    });
  }

  spotsOver(fighterId: BattleFighterId, _width: number, height: number): readonly Spot[] {
    return pointsOver(this.crowd, fighterId, this.lastFrame).map((point) => this.canvas.onPage(point, height)).filter(({ depth }) => depth > NEAREST);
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
    this.scenery.dispose();
    this.crowd.dispose();
    this.footPools.dispose();
    this.fires.dispose();
    this.blood.dispose();
    this.powderView.dispose();
    this.canvas.dispose();
    this.scene.dispose();
  }

  private showBoard(board: Board, frame: StageFrame): void {
    const samePlace = isSamePlace(this.board, board);
    this.board = board;
    this.space = null;
    this.canvas.light.night = board.mood.darkness / 100;
    if (!samePlace) this.lookAt(board);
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

  /** Looks at a board as it was last seen, or else at where the band comes in. */
  private lookAt(board: Board): void {
    const seen = this.sights.of(board);
    this.camera.startView();
    if (seen) {
      this.lookFrom(seen);
      return;
    }
    this.zoomTo(OPENING_DENSITY, board);
    const [first] = board.deployment;
    this.camera.aimAt(first ? { x: (first.x0 + first.x1) / 2, z: (first.z0 + first.z1) / 2 + AHEAD_OF_BAND } : { x: board.width / 2, z: board.depth / 2 });
  }

  private zoomTo(perMetre: number, board: Board): void {
    const { pageHeight } = this.canvas;
    this.canvas.perMetre = Math.min(pageHeight / LEAST_HIGH, Math.max(pageHeight / mostHigh(board), perMetre));
  }

  /** A spot this high over the board, on the page. */
  private onPage(at: Point, height: number, canvasHeight: number): PageSpot {
    return this.canvas.onPage(new Vector3(at.x, heightOf(at) + height, at.z), canvasHeight);
  }

  /** Puts new meshes in the picture: fighters' appear as their models load. */
  private listMeshes(): void {
    const standing: AbstractMesh[] = [...this.scenery.drawn, ...this.crowd.casters];
    const seen = [...this.ground.drawn, ...standing, ...this.footPools.drawn, ...this.canvas.eyes.drawn, ...this.fires.drawn, ...this.blood.drawn, ...this.powderView.drawn];
    this.canvas.list(seen, standing, this.changed);
    this.changed = false;
  }
}
