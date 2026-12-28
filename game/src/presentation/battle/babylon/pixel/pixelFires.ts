import type { Scene } from "@babylonjs/core";
import { Color3, Mesh, VertexData } from "@babylonjs/core";
import type { BoardPicture } from "../../../../application/view/battle/boardPicture";
import type { PropLook } from "../../../../domain/model/scenery";
import { Matrix } from "../../../space/matrix";
import type { Vector3 } from "../../../space/vector3";
import type { BoardFire, GlowingPiece } from "../glowingPieces";
import { glowingPieces } from "../glowingPieces";
import { InstanceBatch } from "../instanceBatch";
import { hueOf } from "./oklab";
import type { PixelCamera } from "./pixelCamera";
import type { PixelLamp } from "./pixelLight";
import type { PixelMaterials } from "./pixelMaterials";
import type { PixelBoardFires } from "./pixelSetting";
import { alphaOf, INKED_VERTEX, KIND, NOISE_GLSL, OKLAB_GLSL } from "./pixelShaders";

/** A fire narrower than this, in metres, such as a lantern's, would be a speck: only its light is drawn. */
const LEAST_DRAWN = 0.4;
/** A flame next to its fire: how much wider it is, and how tall for its width. */
const FLAME = { wider: 1.25, taller: 1.5 };
/** How far a lamp's light reaches, in metres: a fire's by whether it is drawn, a shining thing's past its own edge. */
const REACH = { fire: 6.5, lantern: 4.5, pastEdge: 3 };
/** A flame's colours from its cool edge to its hot middle (Oklab): from how much heat on, how light, how strong, and how far round the colour wheel from its glow, in radians. */
const FLAME_COLOURS = [
  [0, 0.47, 0.17, -0.1],
  [0.1, 0.67, 0.19, 0.12],
  [0.28, 0.82, 0.16, 0.62],
  [0.55, 0.95, 0.09, 1.05],
] as const;

const TURN = Math.PI * 2;

const FLAME_FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
uniform float time;
${OKLAB_GLSL}
${NOISE_GLSL}
void main() {
  vec2 p = vUv;
  // Each fire burns in its own time: its ink's red is a number of its own, and its green the hue it burns in.
  float own = time + vInk.r * 40.0;
  float wave = noise(vec2(p.x * 4.0 + vInk.r * 9.0, p.y * 3.0 - own * 3.0)) * 0.6 + noise(vec2(p.x * 9.0, p.y * 6.0 - own * 5.0)) * 0.4;
  float shape = (1.0 - abs(p.x - 0.5) * 2.0) * (1.0 - p.y) * 1.7 - p.y * 0.35;
  float heat = shape * (0.55 + wave * 0.8) - 0.32;
  if (heat < 0.0) discard;
  vec3 colour = vec3(0.0);
  ${FLAME_COLOURS.map(([from, ...of]) => `if (heat >= ${from.toFixed(2)}) colour = vec3(${of.map((value) => value.toFixed(3)).join(", ")});`).join(" ")}
  float hue = vInk.g * ${TURN.toFixed(5)} + colour.z;
  gl_FragColor = vec4(fromLab(vec3(colour.x, colour.y * cos(hue), colour.y * sin(hue))), ${alphaOf(KIND.glow)});
}`;

/** Something that burns or shines: its colour, where its light comes from, how far that reaches, in metres, and its fires. */
export interface PixelGlow extends Pick<GlowingPiece, "colour" | "light" | "fires"> {
  readonly reach: number;
}

/** The fires on the board: flames that always face the viewer, and the lamps that light what is near them. */
export class PixelFires implements PixelBoardFires {
  private readonly batch: InstanceBatch;
  private fires: readonly (BoardFire & { readonly hue: number })[] = [];
  private shining: readonly PixelLamp[] = [];

  constructor(scene: Scene, materials: PixelMaterials) {
    const mesh = new Mesh("flames", scene);
    const data = new VertexData();
    data.positions = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0];
    data.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1];
    data.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    data.indices = [0, 1, 2, 0, 2, 3];
    data.applyToMesh(mesh);
    mesh.material = materials.keep("flames", { vertexSource: INKED_VERTEX, fragmentSource: FLAME_FRAGMENT });
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.batch = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get drawn(): readonly Mesh[] {
    return [this.batch.mesh];
  }

  get lamps(): readonly PixelLamp[] {
    return this.shining;
  }

  /** Lights this board's glowing props. */
  show(board: BoardPicture, props: readonly PropLook[]): void {
    this.light(glowingPieces(board, props).map((piece) => ({ ...piece, reach: reachOf(piece) })));
  }

  /** Lights these, and puts out the rest. */
  light(glows: readonly PixelGlow[]): void {
    this.shining = glows.map(({ light, reach, colour }) => ({ at: light, reach, colour }));
    this.fires = glows.flatMap(({ colour, fires }) => fires.filter(isDrawn).map((fire) => ({ ...fire, hue: hueOf(colour) })));
  }

  /** Turns the flames to the viewer, those that are in view. */
  draw(camera: PixelCamera, shows: (at: Vector3) => boolean = () => true): void {
    this.batch.begin();
    this.fires.forEach(({ at, width, hue }, index) => {
      if (!shows(at)) return;
      const wide = width * FLAME.wider;
      const turn = Matrix.Scaling(wide, wide * FLAME.taller, 1).multiply(Matrix.RotationY(camera.yaw)).multiply(Matrix.Translation(at.x, at.y, at.z));
      this.batch.add(turn, new Color3((index * 0.37) % 1, hue / TURN, 0));
    });
    this.batch.finish();
  }

  dispose(): void {
    this.batch.mesh.dispose();
  }
}

const isDrawn = ({ width }: BoardFire): boolean => width >= LEAST_DRAWN;

function reachOf({ prop, fires }: GlowingPiece): number {
  if (fires.length === 0) return Math.max(REACH.lantern, Math.max(prop.size.width, prop.size.depth) / 2 + REACH.pastEdge);
  return fires.some(isDrawn) ? REACH.fire : REACH.lantern;
}
