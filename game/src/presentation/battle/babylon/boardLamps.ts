import type { Scene } from "@babylonjs/core";
import { Color3, PointLight } from "@babylonjs/core";
import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { Vector3 } from "../../space/vector3";
import type { GlowingPiece } from "../stage/scenery/glowingPieces";
import type { Glow } from "./atmosphere/boardAtmosphere";
import { engineVector } from "./engineSpace";
import { MAX_LIGHTS } from "./lightCap";

/** Lamps that really light the board; the rest only glow. Two of the lights a material takes are the sky and the moon. */
const MAX_LAMP_LIGHTS = MAX_LIGHTS - 2;
/** How far a lamp's light reaches, in metres. */
const LAMP_RANGE = 9;
/** A lamp's brightness on a pitch-black board; it fades as the board gets brighter. */
const LAMP_INTENSITY = 1.6;

/** The lamps of a board, and all else that glows there: real lights for the first few; the rest glow without lighting their surroundings. */
export class BoardLamps {
  private readonly scene: Scene;
  private readonly lights: PointLight[] = [];

  constructor(scene: Scene) {
    this.scene = scene;
  }

  /** Lights these. Says where each one's fire burns, and its light if it has one. */
  kindle(board: BoardPicture, pieces: readonly GlowingPiece[]): readonly Glow[] {
    // The widest, braziers before lanterns, burn the biggest fires, so they get the real lights first.
    const widestFirst = pieces.toSorted((a, b) => b.prop.size.width - a.prop.size.width);
    return widestFirst.flatMap(({ prop, colour: glow, light: hangs, fires }, index) => {
      const colour = Color3.FromHexString(glow);
      const light = index < MAX_LAMP_LIGHTS ? this.lamp(hangs, colour, board) : null;
      // One light does for all of a piece's fires.
      const burning = fires.length > 0 ? fires : [{ at: hangs, width: 0 }];
      return burning.map(({ at, width }, place): Glow => ({ propId: prop.id, at, width, colour, light: place === 0 ? light : null }));
    });
  }

  putOut(): void {
    for (const light of this.lights.splice(0)) light.dispose();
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
