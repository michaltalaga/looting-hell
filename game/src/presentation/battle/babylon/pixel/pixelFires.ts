import { Color3, Matrix, Mesh, Vector3, VertexData } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { Board } from "../../../../domain/battle/board";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import { InstanceBatch } from "../instanceBatch";
import type { PixelCamera } from "./pixelCamera";
import type { PixelLamp } from "./pixelLight";
import type { PixelMaterials } from "./pixelMaterials";
import { alphaOf, INKED_VERTEX, KIND } from "./pixelShaders";

/** A glowing prop at least this wide, in metres, holds an open fire; a narrower one, such as a lantern, only shines. */
const OPEN_FIRE_WIDTH = 0.55;
/** A flame next to the prop it burns on: how much wider it is, how tall for its width, and how far down it starts. */
const FLAME = { wider: 1.25, taller: 1.5, sunk: 0.12 };
/** Where a lamp's light hangs, as a share of its prop's height, and how far it reaches, in metres: an open fire's farther. */
const LIGHT_HEIGHT = 0.9;
const REACH = { fire: 6.5, lantern: 4.5 };

const FLAME_FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
uniform float time;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = vUv;
  // Each fire burns in its own time: its shade of ink is a number of its own.
  float own = time + vInk.r * 40.0;
  float wave = noise(vec2(p.x * 4.0 + vInk.r * 9.0, p.y * 3.0 - own * 3.0)) * 0.6 + noise(vec2(p.x * 9.0, p.y * 6.0 - own * 5.0)) * 0.4;
  float shape = (1.0 - abs(p.x - 0.5) * 2.0) * (1.0 - p.y) * 1.7 - p.y * 0.35;
  float heat = shape * (0.55 + wave * 0.8) - 0.32;
  if (heat < 0.0) discard;
  gl_FragColor = vec4(heat > 0.55 ? vec3(1.0, 0.94, 0.62) : heat > 0.28 ? vec3(1.0, 0.72, 0.20) : heat > 0.10 ? vec3(0.95, 0.42, 0.10) : vec3(0.74, 0.18, 0.07), ${alphaOf(KIND.glow)});
}`;

/** The fires on the board: flames that always face the viewer, and the lamps that light what is near them. */
export class PixelFires {
  private readonly batch: InstanceBatch;
  private fires: readonly { readonly at: Vector3; readonly width: number }[] = [];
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
  show(board: Board, props: readonly PropDefinition[]): void {
    const glowing = board.pieces.flatMap((piece) => {
      const prop = props.find((candidate) => candidate.id === piece.propId);
      return prop?.glow ? [{ piece, size: prop.size, open: prop.size.width >= OPEN_FIRE_WIDTH }] : [];
    });
    this.shining = glowing.map(({ piece, size, open }) => ({ at: new Vector3(piece.at.x, size.height * LIGHT_HEIGHT, piece.at.z), reach: open ? REACH.fire : REACH.lantern }));
    this.fires = glowing.filter(({ open }) => open).map(({ piece, size }) => ({ at: new Vector3(piece.at.x, size.height - FLAME.sunk, piece.at.z), width: size.width * FLAME.wider }));
  }

  /** Turns the flames to the viewer. */
  draw(camera: PixelCamera): void {
    this.batch.begin();
    this.fires.forEach(({ at, width }, index) => {
      const turn = Matrix.Scaling(width, width * FLAME.taller, 1).multiply(Matrix.RotationY(camera.yaw)).multiply(Matrix.Translation(at.x, at.y, at.z));
      this.batch.add(turn, new Color3((index * 0.37) % 1, 0, 0));
    });
    this.batch.finish();
  }

  dispose(): void {
    this.batch.mesh.dispose();
  }
}
