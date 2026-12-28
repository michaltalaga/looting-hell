import type { Scene } from "@babylonjs/core";
import { Color3, Mesh, VertexData } from "@babylonjs/core";
import { Matrix } from "../../../space/matrix";
import type { Vector3 } from "../../../space/vector3";
import { InstanceBatch } from "../instanceBatch";
import type { PixelMaterials } from "./pixelMaterials";
import { alphaOf, INKED_VERTEX, KIND } from "./pixelShaders";

/** How far from its middle the ring lies as it is made, in metres, and how far above the ground, so it is never covered. */
const RING_RADIUS = 0.42;
const LIFT = 0.028;
/** Half the ring's line, in art pixels. */
const HALF_LINE = 0.62;

/** A ring one art pixel wide whatever the zoom: how many points a point lies from it, by how fast the distance changes. */
const RING_FRAGMENT = `
varying vec2 vUv; varying vec3 vInk;
uniform float across;
void main() {
  float out_ = length(vUv);
  float off = abs(out_ - 0.8) / max(length(vec2(dFdx(out_), dFdy(out_))), 0.00001) / across;
  if (off > ${HALF_LINE}) discard;
  gl_FragColor = vec4(vInk, ${alphaOf(KIND.ground)});
}`;

/** A ring on the ground: its middle, how far from it the line runs, in metres, and its colour (`#rrggbb`). */
export interface PixelRing {
  readonly at: Vector3;
  readonly radius: number;
  readonly colour: string;
}

/** Rings on the ground, such as that round whoever is picked in the camp. */
export class PixelMarks {
  private readonly rings: InstanceBatch;
  private readonly material;

  constructor(scene: Scene, materials: PixelMaterials) {
    this.material = materials.keep("rings", { vertexSource: INKED_VERTEX, fragmentSource: RING_FRAGMENT }, {});
    const mesh = new Mesh("rings", scene);
    const reach = RING_RADIUS / 0.8;
    const data = new VertexData();
    data.positions = [-reach, 0, -reach, reach, 0, -reach, reach, 0, reach, -reach, 0, reach];
    data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    data.uvs = [-1, -1, 1, -1, 1, 1, -1, 1];
    data.indices = [0, 1, 2, 0, 2, 3];
    data.applyToMesh(mesh);
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.isVisible = false;
    this.rings = new InstanceBatch(mesh, { colours: true, settings: false });
  }

  get drawn(): readonly Mesh[] {
    return [this.rings.mesh];
  }

  /** Draws these rings and no others. */
  ring(rings: readonly PixelRing[]): void {
    this.rings.begin();
    for (const { at, radius, colour } of rings) this.rings.add(Matrix.Scaling(radius / RING_RADIUS, 1, radius / RING_RADIUS).multiply(Matrix.Translation(at.x, at.y + LIFT, at.z)), Color3.FromHexString(colour));
    this.rings.finish();
  }

  dispose(): void {
    this.rings.mesh.dispose();
  }
}
