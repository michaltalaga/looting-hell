import type { AbstractEngine } from "@babylonjs/core";
import { ArcRotateCamera, DirectionalLight, HemisphericLight, Material, Matrix, Scene, ShadowGenerator, Vector3 } from "@babylonjs/core";
import type { BoardHighlights } from "../../../application/view/battle/boardHighlights";
import type { BoardCells, BoardPicture } from "../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../domain/model/scenery";
import type { Spot } from "../../space/vector3";
import type { BoardEngine, BoardMoment, SpotOnPage } from "../boardEngine";
import type { Sight } from "../boardSight";
import { distanceFor, FIELD_OF_VIEW } from "../boardSight";
import type { FarTest } from "../crowd/fighterCrowd";
import type { GlowingPiece } from "../stage/scenery/glowingPieces";
import type { Look } from "../storeysInView";
import type { AtmosphereFactory, BoardAtmosphere } from "./atmosphere/boardAtmosphere";
import { BabylonFigures } from "./babylonFigures";
import { BabylonProps } from "./babylonProps";
import { BloodView } from "./blood/bloodView";
import type { BoardGround, BoardGroundFactory } from "./boardGround";
import { BoardLamps } from "./boardLamps";
import { CellOverlay } from "./cellOverlay";
import { drawnWhole } from "./drawnWhole";
import { engineVector } from "./engineSpace";
import { farBySize } from "./fighterDetail";
import type { FighterLight, FighterLightFactory } from "./fighterLight";
import { FootPools, softPools } from "./footPools";
import { glowingMarks } from "./glowingMarks";
import { GroundMarksView } from "./groundMarksView";
import type { ModelSource } from "./modelLibrary";
import { ModelLibrary } from "./modelLibrary";
import { applyMood, showSky } from "./mood";
import { PowderView } from "./shots/powderView";
import type { SurfaceLookFactory } from "./surfaceLook";

const MS_PER_SECOND = 1000;
const SHADOW_MAP_SIZE = 2048;
/** The way moonlight travels: from high in the north, toward the camera as it first looks up the board. */
const MOON_DIRECTION = new Vector3(0.35, -0.42, -0.84);
const QUARTER_TURN = Math.PI / 2;
/** At the start the viewer looks north up the board from its south edge: how steeply down, in radians, and from how far back, in board lengths, which is far enough to see both sides' set-up strips. */
const OPENING = { yaw: 0, pitch: 0.77, away: 1.15 } as const;
/** How far the camera sees, in board lengths. */
const SEES = 6;

/** How the board shows things that are only for show: the scenery's look, the ground, and the air over the board. */
export interface SmoothLooks {
  readonly surfaces: SurfaceLookFactory;
  /** What the board stands on. */
  readonly ground: BoardGroundFactory;
  readonly atmosphere: AtmosphereFactory;
  /** Light for the fighters alone; without it, they have only the board's. */
  readonly fighterLight?: FighterLightFactory;
}

/** Draws a battlefield in smooth 3D with Babylon: the board in its mood, and the fighters in their light. */
export class SmoothBoard implements BoardEngine {
  readonly scene: Scene;
  readonly camera: ArcRotateCamera;
  readonly figures: BabylonFigures;
  readonly props: BabylonProps;
  readonly isFar: FarTest;
  private readonly sky: HemisphericLight;
  private readonly moon: DirectionalLight;
  private readonly shadows: ShadowGenerator;
  private readonly ground: BoardGround;
  private readonly lamps: BoardLamps;
  private readonly fighterLight: FighterLight | undefined;
  private readonly footPools: FootPools;
  private readonly blood: BloodView;
  private readonly powder: PowderView;
  private readonly atmosphere: BoardAtmosphere;
  private readonly cells: CellOverlay;
  private readonly marks: GroundMarksView;
  private board: BoardPicture | null = null;
  private sight: Sight | null = null;
  private casterCount = -1;

  constructor(engine: AbstractEngine, { read, moves }: ModelSource, looks: SmoothLooks) {
    this.scene = new Scene(engine);
    this.scene.skipPointerMovePicking = true;
    this.camera = new ArcRotateCamera("camera", -QUARTER_TURN, QUARTER_TURN - OPENING.pitch, 30, Vector3.Zero(), this.scene);
    this.camera.fov = FIELD_OF_VIEW;
    this.camera.minZ = 0.3;
    this.sky = new HemisphericLight("sky", new Vector3(0, 1, 0), this.scene);
    this.moon = new DirectionalLight("moon", MOON_DIRECTION.normalizeToNew(), this.scene);
    this.moon.position = new Vector3(0, 30, 0);
    this.shadows = new ShadowGenerator(SHADOW_MAP_SIZE, this.moon);
    this.shadows.usePercentageCloserFiltering = true;
    const library = new ModelLibrary(this.scene, read);
    const surfaces = looks.surfaces(this.scene);
    this.ground = looks.ground(this.scene, surfaces);
    this.props = new BabylonProps(this.scene, surfaces, library);
    this.lamps = new BoardLamps(this.scene);
    this.fighterLight = looks.fighterLight?.(this.scene, this.camera);
    this.figures = new BabylonFigures(this.scene, library, { dress: this.fighterLight, moves });
    this.isFar = farBySize(this.camera, engine);
    this.footPools = new FootPools(this.scene, softPools(this.scene));
    this.blood = new BloodView(this.scene);
    this.powder = new PowderView(this.scene);
    this.atmosphere = looks.atmosphere({ scene: this.scene, camera: this.camera, moon: this.moon });
    this.cells = new CellOverlay(this.scene);
    this.marks = new GroundMarksView(this.scene, glowingMarks(this.scene));
  }

  get sinceLast(): number {
    return this.scene.getEngine().getDeltaTime() / MS_PER_SECOND;
  }

  opening(board: BoardPicture): Sight {
    const { yaw, pitch, away } = OPENING;
    return { aim: { x: board.width / 2, z: board.depth / 2 }, yaw, pitch, metresHigh: (longestOf(board) * away) / distanceFor(1) };
  }

  prepareFor(board: BoardPicture): void {
    this.board = board;
    applyMood(this.scene, this.sky, this.moon, board.mood);
    this.camera.maxZ = longestOf(board) * SEES;
  }

  lay(board: BoardPicture, props: readonly PropLook[]): void {
    this.lamps.putOut();
    this.ground.show(board, props);
  }

  kindle(board: BoardPicture, glowing: readonly GlowingPiece[]): void {
    this.atmosphere.show(board, this.lamps.kindle(board, glowing));
    this.casterCount = -1;
  }

  mark(space: BoardCells, highlights: BoardHighlights, storeys: BoardMoment["storeys"]): void {
    if (space.isSeamless) this.marks.draw(highlights, storeys);
    else this.cells.draw(space, highlights, storeys);
  }

  look(sight: Sight): void {
    if (sight === this.sight) return;
    this.sight = sight;
    const { aim, yaw, pitch, metresHigh } = sight;
    this.camera.alpha = -QUARTER_TURN - yaw;
    this.camera.beta = QUARTER_TURN - pitch;
    this.camera.radius = distanceFor(metresHigh);
    // Keeps its angles and its distance, where by itself it would turn to its new aim.
    this.camera.setTarget(new Vector3(aim.x, 0, aim.z), false, false, true);
  }

  draw({ seconds, storeys: { isUnderground }, feet, blood, smoke }: BoardMoment): void {
    this.ground.setShown(!isUnderground);
    this.footPools.draw(feet);
    this.blood.draw(blood);
    this.powder.draw(smoke, this.camera);
    this.castShadows();
    this.atmosphere.update(seconds, isUnderground);
    if (this.board) showSky(this.scene, this.board.mood, isUnderground);
  }

  onPage(spot: Spot, width: number, height: number): SpotOnPage {
    const { x, y, z } = Vector3.Project(engineVector(spot), Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(width, height));
    const ahead = Vector3.TransformCoordinates(engineVector(spot), this.camera.getViewMatrix()).z;
    return { x, y, perMetre: (height * distanceFor(1)) / ahead, isAhead: z > 0 && z < 1 };
  }

  lookThrough(x: number, y: number, width: number, height: number): Look {
    const view = this.camera.getViewMatrix();
    const projection = this.camera.getProjectionMatrix();
    const near = Vector3.Unproject(new Vector3(x, y, 0), width, height, Matrix.Identity(), view, projection);
    const far = Vector3.Unproject(new Vector3(x, y, 1), width, height, Matrix.Identity(), view, projection);
    return { from: near, step: far.subtract(near) };
  }

  render(): void {
    this.scene.render();
  }

  isWhole(): boolean {
    return drawnWhole(this.scene);
  }

  dispose(): void {
    this.atmosphere.dispose();
    this.blood.dispose();
    this.powder.dispose();
    this.ground.dispose();
    this.lamps.putOut();
    this.fighterLight?.dispose();
    this.footPools.dispose();
    this.cells.dispose();
    this.marks.dispose();
    this.scene.dispose();
  }

  private castShadows(): void {
    const casters = [...this.props.drawn, ...this.figures.meshes];
    if (casters.length === this.casterCount) return;
    this.casterCount = casters.length;
    const map = this.shadows.getShadowMap();
    if (map) map.renderList = casters;
    // Materials decide whether they read the shadow map when they compile, so they must look again now the casters changed.
    this.scene.markAllMaterialsAsDirty(Material.LightDirtyFlag);
  }
}

const longestOf = ({ width, depth }: BoardPicture): number => Math.max(width, depth);
