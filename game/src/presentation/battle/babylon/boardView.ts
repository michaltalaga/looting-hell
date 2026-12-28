import type { AbstractMesh, Scene } from "@babylonjs/core";
import { Color3, PointLight } from "@babylonjs/core";
import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../domain/model/scenery";
import type { Vector3 } from "../../space/vector3";
import type { ModelUrl } from "../modelCatalogue";
import type { Glow } from "./atmosphere/boardAtmosphere";
import type { BoardGround } from "./boardGround";
import { engineVector } from "./engineSpace";
import { glowingPieces } from "./glowingPieces";
import type { HousePick, OnPage, PageSpot } from "./housePicks";
import { MAX_LIGHTS } from "./lightCap";
import type { ModelLibrary } from "./modelLibrary";
import type { BoardSeen } from "./movingParts";
import type { SceneryOf } from "./sceneryView";
import { SceneryView } from "./sceneryView";
import type { SurfaceLook } from "./surfaceLook";

/** Lamps that really light the board; the rest only glow. Two of the lights a material takes are the sky and the moon. */
const MAX_LAMP_LIGHTS = MAX_LIGHTS - 2;
/** How far a lamp's light reaches, in metres. */
const LAMP_RANGE = 9;
/** A lamp's brightness on a pitch-black board; it fades as the board gets brighter. */
const LAMP_INTENSITY = 1.6;

/** The board drawn: its ground, its scenery and its lamps. From its cellars only those are seen. */
export class BoardView {
  private readonly scene: Scene;
  private readonly ground: BoardGround;
  private readonly scenery: SceneryView;
  private readonly lights: PointLight[] = [];
  private readonly glowing: Glow[] = [];

  constructor(scene: Scene, ground: BoardGround, look: SurfaceLook, library: ModelLibrary, modelUrl: ModelUrl) {
    this.scene = scene;
    this.ground = ground;
    this.scenery = new SceneryView(scene, look, library, modelUrl);
  }

  /** The board's glowing pieces: where each one's fire burns, and its light if it has one. */
  get glows(): readonly Glow[] {
    return this.glowing;
  }

  /** The meshes that cast shadows: the scenery. */
  get casters(): readonly AbstractMesh[] {
    return this.scenery.drawn;
  }

  /** Draws this board in place of the one before, with what lies about on it, once the models of its props have loaded. Says whether it was drawn. */
  async show(shown: SceneryOf): Promise<boolean> {
    const { board, props } = shown;
    const drawn = await this.scenery.show(shown, () => {
      this.clear();
      this.ground.show(board, props);
    });
    if (!drawn) return false;
    this.lamps(board, props);
    return true;
  }

  /** Moves what moves on the board on by so many seconds: the parts of its houses, and what is carried off it. */
  follow(seen: BoardSeen, seconds: number): void {
    this.ground.setShown(!seen.storeys.isUnderground);
    this.scenery.follow(seen, seconds);
  }

  /** What of a house is seen at this spot of the picture. */
  houseAt(spot: PageSpot, onPage: OnPage): HousePick | null {
    return this.scenery.houseAt(spot, onPage);
  }

  dispose(): void {
    this.scenery.dispose();
    this.ground.dispose();
    this.clear();
  }

  private clear(): void {
    for (const light of this.lights.splice(0)) light.dispose();
    this.glowing.splice(0);
  }

  /** Real lights for the first few glowing pieces; the rest glow without lighting their surroundings. */
  private lamps(board: BoardPicture, props: readonly PropLook[]): void {
    // The widest, braziers before lanterns, burn the biggest fires, so they get the real lights first.
    const glowing = glowingPieces(board, props).sort((a, b) => b.prop.size.width - a.prop.size.width);
    glowing.forEach(({ prop, colour: glow, light: hangs, fires }, index) => {
      const colour = Color3.FromHexString(glow);
      const light = index < MAX_LAMP_LIGHTS ? this.lamp(hangs, colour, board) : null;
      // One light does for all of a piece's fires.
      const burning = fires.length > 0 ? fires : [{ at: hangs, width: 0 }];
      burning.forEach(({ at, width }, place) => this.glowing.push({ propId: prop.id, at, width, colour, light: place === 0 ? light : null }));
    });
  }

  private lamp(at: Vector3, colour: Color3, board: BoardPicture): PointLight {
    const light = new PointLight(`lamp ${this.lights.length}`, engineVector(at), this.scene);
    light.diffuse = colour;
    light.specular = Color3.Black();
    light.range = LAMP_RANGE;
    light.intensity = LAMP_INTENSITY * (0.25 + (0.75 * board.mood.darkness) / 100);
    this.lights.push(light);
    return light;
  }
}
