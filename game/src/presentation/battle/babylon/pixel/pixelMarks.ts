import { Color3, Matrix, Mesh, VertexData } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { BattleFighter } from "../../../../domain/battle/battleState";
import { isStanding } from "../../../../domain/battle/battleState";
import { InstanceBatch } from "../instanceBatch";
import { SIDE_COLOURS } from "../markers";
import type { PixelMaterials } from "./pixelMaterials";
import { alphaOf, KIND, INKED_VERTEX } from "./pixelShaders";

/** How far from a fighter's middle the ring under them lies, in metres, and how far above the ground, so it is never covered. */
const RING_RADIUS = 0.42;
const LIFT = 0.02;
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

/** The rings under standing fighters, each in its side's colour. */
export class PixelMarks {
  private readonly rings: InstanceBatch;
  private readonly material;

  constructor(scene: Scene, materials: PixelMaterials) {
    this.material = materials.keep("rings", { vertexSource: INKED_VERTEX, fragmentSource: RING_FRAGMENT }, { uniforms: ["across"] });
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

  /** How many points lie along an art pixel's side. */
  set pointsAcross(points: number) {
    this.material.setFloat("across", points);
  }

  draw(fighters: readonly BattleFighter[], sideIndex: (sideId: string) => number): void {
    this.rings.begin();
    for (const fighter of fighters.filter(isStanding)) this.rings.add(Matrix.Translation(fighter.at.x, LIFT, fighter.at.z), Color3.FromHexString(SIDE_COLOURS[sideIndex(fighter.sideId) % SIDE_COLOURS.length] as string));
    this.rings.finish();
  }

  dispose(): void {
    this.rings.mesh.dispose();
  }
}
