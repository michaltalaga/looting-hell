import type { AbstractEngine, AbstractMesh } from "@babylonjs/core";
import { Scene } from "@babylonjs/core";
import type { BoardHighlights } from "../../../../application/view/battle/boardHighlights";
import { NOTHING_LIT } from "../../../../application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../../domain/model/scenery";
import type { Spot } from "../../../space/vector3";
import type { BoardEngine, BoardMoment, SpotOnPage } from "../../boardEngine";
import type { Sight } from "../../boardSight";
import type { GlowingPiece } from "../../stage/scenery/glowingPieces";
import type { Look, StoreysInView } from "../../storeysInView";
import { BabylonFigures } from "../babylonFigures";
import { BabylonProps } from "../babylonProps";
import { drawnWhole } from "../drawnWhole";
import { FootPools } from "../footPools";
import { GroundMarksView } from "../groundMarksView";
import type { ModelSource } from "../modelLibrary";
import { ModelLibrary } from "../modelLibrary";
import { flatMarks } from "./flatMarks";
import { PixelBlood } from "./pixelBlood";
import type { PixelView } from "./pixelCanvas";
import { PixelCanvas } from "./pixelCanvas";
import { faceInPose } from "./pixelFace";
import { NEAREST } from "./pixelLens";
import { PixelPowder } from "./pixelPowder";
import type { PixelBoardFires, PixelBoardGround, PixelSetting } from "./pixelSetting";
import { ringedPools } from "./ringedPools";
import { BoardTouches } from "./touches/boardTouches";

/** On a board not seen before: page pixels to a metre at the start, how far ahead of the middle of the ground the band comes in on the camera aims, in metres, and which way and how steeply down it looks: up the board, a little across, so hexes and houses show two sides. */
const OPENING = { density: 26, ahead: 3.25, yaw: -0.42, pitch: 0.62 } as const;
const MS_PER_SECOND = 1000;

/** How a board is shown in pixels: what it is set in, how large its art pixels are, and how it sees depth. */
export interface PixelBoardLooks extends PixelSetting, PixelView {}

/** Draws a battlefield as pixel art with Babylon. */
export class PixelBoard implements BoardEngine {
  readonly scene: Scene;
  readonly canvas: PixelCanvas;
  readonly figures: BabylonFigures;
  readonly props: BabylonProps;
  private readonly ground: PixelBoardGround;
  private readonly marks: GroundMarksView;
  private readonly footPools: FootPools;
  private readonly fires: PixelBoardFires;
  private readonly blood: PixelBlood;
  private readonly powder: PixelPowder;
  private readonly touches = new BoardTouches();
  /** The board that stands there, null while another is on its way, and the cells its ground was last drawn for. */
  private laid: { readonly board: BoardPicture; readonly props: readonly PropLook[] } | null = null;
  private space: BoardCells | null = null;
  /** The meshes in the picture have changed though there may be as many. */
  private changed = false;

  constructor(engine: AbstractEngine, { read, moves }: ModelSource, looks: PixelBoardLooks) {
    this.scene = new Scene(engine);
    this.canvas = new PixelCanvas(this.scene, looks, looks.beyond, looks.sunFor(OPENING.yaw), this.touches.all);
    const { materials } = this.canvas;
    this.ground = looks.ground(this.scene, materials);
    this.marks = new GroundMarksView(this.scene, flatMarks(materials));
    const library = new ModelLibrary(this.scene, read);
    this.props = new BabylonProps(this.scene, this.canvas.scenery, library);
    this.figures = new BabylonFigures(this.scene, library, { dress: this.canvas.fighters, moves });
    this.footPools = new FootPools(this.scene, ringedPools(materials));
    this.fires = looks.fires(this.scene, materials);
    this.blood = new PixelBlood(this.scene, materials);
    this.powder = new PixelPowder(this.scene, materials);
  }

  get sinceLast(): number {
    return this.scene.getEngine().getDeltaTime() / MS_PER_SECOND;
  }

  opening({ comeInAt: first, width, depth }: BoardPicture): Sight {
    const { density, ahead, yaw, pitch } = OPENING;
    const aim = first ? { x: (first.x0 + first.x1) / 2, z: (first.z0 + first.z1) / 2 + ahead } : { x: width / 2, z: depth / 2 };
    return { aim, yaw, pitch, metresHigh: this.canvas.pageHeight / density };
  }

  prepareFor(board: BoardPicture): void {
    this.laid = null;
    this.canvas.light.night = board.mood.darkness / 100;
    this.canvas.isNightAround = board.mood.around === "night";
    this.touches.showPlace(board.mood);
  }

  lay(board: BoardPicture, props: readonly PropLook[]): void {
    this.laid = { board, props };
    this.space = null;
  }

  kindle(_board: BoardPicture, glowing: readonly GlowingPiece[]): void {
    this.fires.show(glowing);
    this.canvas.light.shine(this.fires.lamps);
    this.changed = true;
  }

  mark(space: BoardCells, highlights: BoardHighlights, storeys: StoreysInView): void {
    // The cells may be those of a board that is yet to come.
    if (!this.laid) return;
    if (space !== this.space) {
      this.space = space;
      this.ground.show(this.laid.board, space, this.laid.props);
      this.changed = true;
    }
    this.changed = this.ground.follow(space, storeys) || this.changed;
    if (space.isSeamless) this.marks.draw(highlights, storeys);
    this.ground.light(space.isSeamless ? NOTHING_LIT : highlights);
  }

  look({ aim, yaw, pitch, metresHigh }: Sight): void {
    const { camera } = this.canvas;
    camera.yaw = yaw;
    camera.pitch = pitch;
    camera.aimAt(aim);
    this.canvas.perMetre = this.canvas.pageHeight / metresHigh;
    this.canvas.place();
  }

  draw(moment: BoardMoment): void {
    const { seconds, storeys, feet, blood, smoke, poses } = moment;
    const { camera, light, eyes } = this.canvas;
    light.time += seconds;
    this.canvas.isUnderground = storeys.isUnderground;
    light.lightNear(camera.target, storeys.shows);
    this.touches.follow(moment);
    this.footPools.draw(feet);
    this.fires.draw(camera, storeys.shows);
    this.blood.draw(blood, camera);
    this.powder.draw(smoke, camera);
    eyes.draw(poses().flatMap((pose) => faceInPose(pose) ?? []), camera);
  }

  onPage(spot: Spot, _width: number, height: number): SpotOnPage {
    const { x, y, perMetre, depth } = this.canvas.onPage(spot, height);
    // With perspective the camera may stand among the fighters.
    return { x, y, perMetre, isAhead: depth > NEAREST };
  }

  lookThrough(x: number, y: number, _width: number, height: number): Look {
    return this.canvas.lookThrough(x, y, height);
  }

  render(): void {
    this.listMeshes();
    this.canvas.render();
  }

  isWhole(): boolean {
    return drawnWhole(this.scene) && this.canvas.isReady;
  }

  dispose(): void {
    this.ground.dispose();
    this.marks.dispose();
    this.footPools.dispose();
    this.fires.dispose();
    this.blood.dispose();
    this.powder.dispose();
    this.canvas.dispose();
    this.scene.dispose();
  }

  /** Puts new meshes in the picture: fighters' appear as their models load. */
  private listMeshes(): void {
    const standing: AbstractMesh[] = [...this.props.drawn, ...this.figures.meshes];
    const seen = [...this.ground.drawn, ...this.marks.drawn, ...standing, ...this.footPools.drawn, ...this.canvas.eyes.drawn, ...this.fires.drawn, ...this.blood.drawn, ...this.powder.drawn];
    this.canvas.list(seen, standing, this.changed);
    this.changed = false;
  }
}
