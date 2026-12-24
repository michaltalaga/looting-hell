import { Color4, PBRMaterial, Scene, Vector3 } from "@babylonjs/core";
import type { AbstractEngine, AbstractMesh, Mesh } from "@babylonjs/core";
import type { TacticalHighlights } from "../../../../application/battle/tactics/tacticalBattle";
import type { Board } from "../../../../domain/battle/board";
import type { BattleFighter, BattleFighterId } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import type { GridSpace } from "../../../../domain/battle/ports/gridSpace";
import type { Point } from "../../../../domain/battle/point";
import type { SightKeeper } from "../../boardSight";
import { isSamePlace, LEAST_HIGH, mostHigh } from "../../boardSight";
import type { BoardEvent, GridStage, Picked, ScreenSpot, StageFrame } from "../../boardStage";
import type { ModelUrl } from "../../modelCatalogue";
import { Spatter } from "../blood/spatter";
import { spillOf } from "../blood/spill";
import type { FighterDress } from "../fighterCrowd";
import { FighterCrowd } from "../fighterCrowd";
import type { ReadModel } from "../modelLibrary";
import { ModelLibrary } from "../modelLibrary";
import { SceneryView } from "../sceneryView";
import { PixelBlood } from "./pixelBlood";
import type { PictureSpot } from "./pixelCamera";
import { PixelCamera } from "./pixelCamera";
import { steerByMouse } from "./pixelCameraControls";
import { PixelEyes } from "./pixelEyes";
import { PixelFires } from "./pixelFires";
import { PixelGround } from "./pixelGround";
import type { PixelLens } from "./pixelLens";
import { NEAREST } from "./pixelLens";
import { PixelLight } from "./pixelLight";
import { PixelMarks } from "./pixelMarks";
import { PixelMaterials } from "./pixelMaterials";
import { PixelPicture } from "./pixelPicture";
import { PixelSurfaces } from "./pixelSurfaces";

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

/** How the board shows in pixels: how many page pixels wide each is, and how the camera sees depth. */
export interface PixelView {
  readonly pixelSize: number;
  readonly lens: PixelLens;
}

/** The battle on the hex board drawn as pixel art. */
export class PixelStage implements GridStage {
  private readonly engine: AbstractEngine;
  private readonly scene: Scene;
  private readonly pixelSize: number;
  private readonly sights: SightKeeper;
  private readonly light = new PixelLight();
  private readonly materials: PixelMaterials;
  private readonly camera: PixelCamera;
  private readonly picture: PixelPicture;
  private readonly ground: PixelGround;
  private readonly scenery: SceneryView;
  private readonly crowd: FighterCrowd;
  private readonly marks: PixelMarks;
  private readonly eyes: PixelEyes;
  private readonly fires: PixelFires;
  private readonly spatter = new Spatter();
  private readonly blood: PixelBlood;
  private readonly letGo: () => void;
  private board: Board | null = null;
  private lastFrame: StageFrame | null = null;
  private space: GridSpace | null = null;
  private sceneryPending = false;
  /** Page pixels to a metre; 0 until a board is shown. */
  private perMetre = 0;
  private listed = 0;
  private followed: BattleFighterId | null = null;

  /** Shows a board as `sights` last saw it, if it did: stages that share them show the same view one after another. */
  constructor(engine: AbstractEngine, read: ReadModel, modelUrl: ModelUrl, { pixelSize, lens }: PixelView, sights: SightKeeper) {
    this.engine = engine;
    this.sights = sights;
    this.pixelSize = pixelSize;
    this.scene = new Scene(engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.clearColor = new Color4(0, 0, 0, 1);
    this.camera = new PixelCamera(this.scene, lens);
    // The scene itself draws nothing: everything goes through the picture's own targets.
    this.scene.activeCamera = this.camera.camera;
    this.camera.camera.layerMask = 0;
    this.materials = new PixelMaterials(this.scene, this.light);
    this.picture = new PixelPicture(this.scene, this.camera.camera, lens, this.materials.pressed);
    this.ground = new PixelGround(this.scene, this.materials);
    const library = new ModelLibrary(this.scene, read);
    this.scenery = new SceneryView(this.scene, new PixelSurfaces(this.materials), library, modelUrl);
    this.crowd = new FighterCrowd(this.scene, library, () => false, dressedBy(this.materials));
    this.marks = new PixelMarks(this.scene, this.materials);
    this.eyes = new PixelEyes(this.scene, this.materials);
    this.fires = new PixelFires(this.scene, this.materials);
    this.blood = new PixelBlood(this.scene, this.materials);
    this.letGo = steerByMouse(engine.getRenderingCanvas() as HTMLCanvasElement, {
      turnBy: (right, down) => {
        this.turn(-right * DRAG_TURN);
        this.camera.pitch += down * DRAG_TURN;
      },
      pushBy: (right, down) => this.pan(-right / this.perMetre, down / this.perMetre / Math.sin(this.camera.pitch)),
      zoomBy: (steps) => this.zoom(steps),
    });
  }

  get isReady(): boolean {
    return this.board !== null && !this.sceneryPending && !this.crowd.loading && this.picture.isReady;
  }

  draw(frame: StageFrame): void {
    const { state } = frame;
    this.lastFrame = frame;
    const seconds = Math.min(this.engine.getDeltaTime() / MS_PER_SECOND, LONGEST_STEP);
    if (state.board !== this.board) this.showBoard(state.board, frame);
    this.light.time += seconds;
    this.crowd.draw(state.fighters, frame.figureOf, state.clock);
    this.marks.draw(state.fighters, frame.sideIndex);
    this.follow(state.fighters, frame.chosen);
    this.placeCamera(state.board, seconds);
    this.light.follow(this.camera.yaw, this.camera.target);
    this.fires.draw(this.camera);
    this.spatter.step(seconds, state.board);
    this.blood.draw(this.spatter, this.camera);
    this.eyes.draw(state.fighters.flatMap((fighter) => this.crowd.poseOf(fighter.id, frame.figureOf(fighter)) ?? []), this.camera);
  }

  announce(event: BoardEvent): void {
    const spill = this.lastFrame && spillOf(event, this.lastFrame, (figure) => this.crowd.heightOf(figure));
    if (spill) this.spatter.spill(spill);
  }

  drawCells(space: GridSpace, highlights: TacticalHighlights): void {
    if (space !== this.space && this.board) {
      this.space = space;
      this.ground.show(this.board, space);
      this.listed = 0;
    }
    this.ground.light(highlights);
  }

  render(): void {
    this.listMeshes();
    this.materials.update();
    this.picture.draw({ time: this.light.time, drift: this.camera.drift });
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
    const at = this.camera.groundAt(x / this.pagePixel, (height - y) / this.pagePixel);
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
    if (this.board && this.perMetre > 0) this.zoomTo(this.perMetre * Math.exp(steps), this.board);
  }

  dispose(): void {
    if (this.board && this.perMetre > 0) this.sights.keep(this.board, { aim: this.camera.target, yaw: this.camera.yaw, pitch: this.camera.pitch, metresHigh: this.pageHeight / this.perMetre });
    this.letGo();
    this.picture.dispose();
    this.ground.dispose();
    this.scenery.dispose();
    this.crowd.dispose();
    this.marks.dispose();
    this.eyes.dispose();
    this.fires.dispose();
    this.blood.dispose();
    this.materials.dispose();
    this.scene.dispose();
  }

  /** The canvas's own pixels to an art pixel: whole, so all are the same size. */
  private get canvasPixel(): number {
    return Math.max(1, Math.round(this.pixelSize / this.engine.getHardwareScalingLevel()));
  }

  /** An art pixel's size on the page. */
  private get pagePixel(): number {
    return this.canvasPixel * this.engine.getHardwareScalingLevel();
  }

  /** The canvas's height on the page, in pixels. */
  private get pageHeight(): number {
    return this.engine.getRenderHeight() * this.engine.getHardwareScalingLevel();
  }

  private showBoard(board: Board, frame: StageFrame): void {
    const samePlace = isSamePlace(this.board, board);
    this.board = board;
    this.space = null;
    this.light.night = board.mood.darkness / 100;
    if (!samePlace) this.lookAt(board);
    // Whoever is chosen already doesn't move the view it opens with.
    [this.followed = null] = frame.chosen;
    this.sceneryPending = true;
    void this.scenery.show(board, frame.props, () => {
      this.fires.show(board, frame.props);
      this.light.shine(this.fires.lamps);
    }).then((drawn) => {
      if (!drawn) return;
      this.sceneryPending = false;
      this.listed = 0;
    });
  }

  /** Looks at a board as it was last seen, or else at where the player sets up. */
  private lookAt(board: Board): void {
    const seen = this.sights.of(board);
    this.camera.startView();
    this.zoomTo(seen ? this.pageHeight / seen.metresHigh : OPENING_DENSITY, board);
    if (seen) {
      this.camera.yaw = seen.yaw;
      this.camera.pitch = seen.pitch;
      this.camera.aimAt(seen.aim);
      return;
    }
    const [first] = board.deployment;
    this.camera.aimAt(first ? { x: (first.x0 + first.x1) / 2, z: (first.z0 + first.z1) / 2 + AHEAD_OF_ZONE } : { x: board.width / 2, z: board.depth / 2 });
  }

  private placeCamera(board: Board, seconds: number): void {
    const [width, height] = [this.engine.getRenderWidth(), this.engine.getRenderHeight()];
    const pixel = this.canvasPixel;
    const size = { columns: Math.max(1, Math.ceil(width / pixel)), rows: Math.max(1, Math.ceil(height / pixel)), pixel };
    this.picture.resize(size);
    this.ground.pointsAcross = this.picture.across;
    this.marks.pointsAcross = this.picture.across;
    this.camera.place({ ...size, density: this.perMetre / this.pagePixel }, board, seconds);
  }

  private zoomTo(perMetre: number, board: Board): void {
    this.perMetre = Math.min(this.pageHeight / LEAST_HIGH, Math.max(this.pageHeight / mostHigh(board), perMetre));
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

  /** A spot this high over the board, in page pixels from the canvas's top left, with how deep it lies in metres and the page pixels to a metre there. */
  private onPage(at: Point, height: number, canvasHeight: number): PictureSpot & { readonly perMetre: number } {
    const spot = this.camera.spotOf(new Vector3(at.x, height, at.z));
    return { x: spot.x * this.pagePixel, y: canvasHeight - spot.y * this.pagePixel, depth: spot.depth, perMetre: this.camera.densityAt(spot.depth) * this.pagePixel };
  }

  /** Puts new meshes in the picture: fighters' appear as their models load. */
  private listMeshes(): void {
    const standing: AbstractMesh[] = [...this.scenery.drawn, ...this.crowd.casters];
    const seen = [...this.ground.drawn, ...standing, ...this.marks.drawn, ...this.eyes.drawn, ...this.fires.drawn, ...this.blood.drawn];
    if (seen.length === this.listed) return;
    this.listed = seen.length;
    this.picture.list(seen, standing);
  }
}

/** Draws fighters' own pictures and what they hold in pixel materials. */
function dressedBy(materials: PixelMaterials): FighterDress {
  const plain = (mesh: Mesh) => {
    if (mesh.material instanceof PBRMaterial) mesh.material = materials.held(mesh.material.albedoColor.toGammaSpace());
  };
  return {
    held: plain,
    body: (mesh) => {
      const picture = mesh.material instanceof PBRMaterial ? mesh.material.albedoTexture : null;
      if (picture) mesh.material = materials.figure(picture.uniqueId.toString(), picture);
      else plain(mesh);
    },
  };
}
