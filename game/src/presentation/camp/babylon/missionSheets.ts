import { Color3, DynamicTexture, Mesh, PBRMaterial, TransformNode, VertexData } from "@babylonjs/core";
import type { AbstractMesh, Scene } from "@babylonjs/core";
import type { SheetStrip } from "../../dom/board/missionBoardView";
import type { Standing } from "../road/ground";
import { nailSheets, PLANKS } from "../road/missionBoard";
import type { NailedSheet } from "../road/missionBoard";
import { LIGHTS, turnOf } from "./campModels";

/** A sheet is held by its nail and curls away from the planks towards its foot: so far, in metres, in so many steps down. */
const CURL = { out: 0.035, steps: 5 } as const;
/** Where its torn edge ends, of how much of the paper there is. */
const TORN = 0.5;
/** How much of the camp's light the pale paper gives back, and how much it shines of its own: so that it can be made out as well in a dim corner as beside a lamp, where it would glare. */
const PAPER = { lit: new Color3(0.2, 0.17, 0.13), own: new Color3(0.19, 0.168, 0.13) } as const;

/** The missions' sheets on the board that stands in the camp, one for each: a single mesh, whatever their number. */
export class MissionSheets {
  private readonly scene: Scene;
  private readonly node: TransformNode;
  private mesh: Mesh | null = null;

  /** `height`: how high the ground is where the board stands. */
  constructor(scene: Scene, board: Standing, height: number) {
    this.scene = scene;
    this.node = new TransformNode("mission sheets", scene);
    this.node.position.set(board.x, height, board.z);
    this.node.rotation.y = turnOf(board.turn);
  }

  /** What is drawn of them. */
  get meshes(): readonly AbstractMesh[] {
    return this.mesh ? [this.mesh] : [];
  }

  /** Nails these up in place of those there were; none without a picture of them. */
  nail(strip: SheetStrip | null): void {
    this.mesh?.dispose(false, true);
    this.mesh = null;
    if (!strip || strip.hangs.length === 0) return;
    const sheets = nailSheets(strip.hangs.length);
    const mesh = new Mesh("mission sheets", this.scene);
    mesh.parent = this.node;
    sheetsOf(sheets, strip.hangs).applyToMesh(mesh);
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.material = this.paper(strip.picture);
    this.mesh = mesh;
  }

  /** Whether they are seen: not while the same sheets lie over the picture, to be read. */
  setShown(shown: boolean): void {
    this.mesh?.setEnabled(shown);
  }

  private paper(picture: HTMLCanvasElement): PBRMaterial {
    const texture = new DynamicTexture("mission sheets", picture, this.scene, true);
    texture.update(true);
    texture.hasAlpha = true;
    texture.anisotropicFilteringLevel = 8;
    const material = new PBRMaterial("mission sheets", this.scene);
    material.albedoTexture = texture;
    material.albedoColor = PAPER.lit;
    material.emissiveTexture = texture;
    material.emissiveColor = PAPER.own;
    material.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
    material.alphaCutOff = TORN;
    material.metallic = 0;
    material.roughness = 1;
    material.maxSimultaneousLights = LIGHTS;
    return material;
  }
}

/** The sheets as triangles before the planks, each with its own column of the picture. */
function sheetsOf(sheets: readonly NailedSheet[], hangs: SheetStrip["hangs"]): VertexData {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  sheets.forEach(({ right, up, wide, high }, index) => {
    const { tilt, drop } = hangs[index] ?? { tilt: 0, drop: 0 };
    const lean = (tilt * Math.PI) / 180;
    const first = positions.length / 3;
    for (let step = 0; step <= CURL.steps; step += 1) {
      const down = step / CURL.steps;
      for (const side of [0, 1]) {
        const [x, y] = [(side - 0.5) * wide, (0.5 - down) * high];
        // The board's front looks along +Z here, and its right, as one looks at it, is -X.
        positions.push(-(right + x * Math.cos(lean) + y * Math.sin(lean)), PLANKS.middle + up - drop * wide - x * Math.sin(lean) + y * Math.cos(lean), PLANKS.out + CURL.out * down ** 2);
        uvs.push((index + side) / sheets.length, 1 - down);
      }
      if (step === 0) continue;
      const corner = first + step * 2;
      indices.push(corner - 2, corner, corner - 1, corner - 1, corner, corner + 1);
    }
  });
  const data = new VertexData();
  Object.assign(data, { positions, uvs, indices, normals: [] });
  VertexData.ComputeNormals(positions, indices, data.normals as number[]);
  return data;
}
