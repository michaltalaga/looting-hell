import type { AbstractMesh, AssetContainer, Mesh, Scene } from "@babylonjs/core";
import { DynamicTexture, Mesh as EngineMesh, PBRMaterial, TransformNode, VertexBuffer, VertexData } from "@babylonjs/core";
import type { CornerKind, Hanging, LoosePart, ModelPart, Sheet, Standing, ThingEngine, ThingModel } from "../../engine/thingEngine";
import type { Canvas } from "../../ui/piece";
import type { Sight } from "../../space/eye";
import { Matrix } from "../../space/matrix";
import { Vector3 } from "../../space/vector3";
import { engineMatrix, engineRay } from "./engineSpace";
import { modelAtAll } from "./manyPlaces";
import type { ModelLibrary } from "./modelLibrary";
import { notesOn } from "./notes";
import { WIND, WIND_WIDE } from "./wind/looseCloth";

/** Gives what stands still materials of its own, each once as its model loads. */
export interface ThingDress {
  /** A thing that stands still: a building, scenery, a bed. */
  readonly still: (mesh: Mesh) => void;
  /** Pale sheets of paper with a picture on them, cut out along its edge. */
  readonly paper: (mesh: Mesh) => void;
}

/** What Babylon calls the numbers of a corner that move with it, and how many there are of each. */
const MOVED: readonly { readonly kind: CornerKind; readonly buffer: string; readonly wide: number }[] = [
  { kind: "places", buffer: VertexBuffer.PositionKind, wide: 3 },
  { kind: "facings", buffer: VertexBuffer.NormalKind, wide: 3 },
  { kind: "lies", buffer: VertexBuffer.TangentKind, wide: 4 },
  { kind: "wind", buffer: WIND, wide: WIND_WIDE },
];
/** Where a sheet's edge ends, of how much of the paper there is. */
const TORN = 0.5;
/** How sharp a sheet's picture stays where it is seen aslant. */
const SHARPNESS = 8;

/** Whatever is drawn as one, and whether it stands in many places. */
interface Drawn {
  readonly meshes: readonly AbstractMesh[];
  readonly isMany: boolean;
}

/** Draws with Babylon what stands still. A model loads once however many times it is stood somewhere. */
export class BabylonThings implements ThingEngine {
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: ThingDress;
  private readonly models = new WeakMap<AssetContainer, ThingModel>();
  private readonly shown = new Set<Drawn>();
  private readonly sheets = new Set<Mesh>();
  private changed = true;

  constructor(scene: Scene, library: ModelLibrary, dress: ThingDress) {
    this.scene = scene;
    this.library = library;
    this.dress = dress;
  }

  /** What all that is to be seen is drawn of. */
  get drawn(): readonly AbstractMesh[] {
    return [...this.shown].flatMap(({ meshes }) => meshes);
  }

  /** The sheets of paper that hang there, too thin to throw a shadow. */
  get papers(): readonly AbstractMesh[] {
    return [...this.sheets];
  }

  /** Whether anything else stands or hangs there to be seen than when this was last asked. */
  hasChanged(): boolean {
    const { changed } = this;
    this.changed = false;
    return changed;
  }

  async modelOf(url: string): Promise<ThingModel> {
    const container = await this.library.get(url);
    const found = this.models.get(container) ?? {
      parts: partsIn(container),
      stand: (name, at) => this.stand(container, name, at),
      standAll: (name, places) => this.standAll(container, name, places),
    };
    this.models.set(container, found);
    return found;
  }

  hang(name: string, { corners, pictured, faces }: Sheet, picture: Canvas): Hanging {
    const mesh = new EngineMesh(name, this.scene);
    const data = new VertexData();
    Object.assign(data, { positions: [...corners], uvs: [...pictured], indices: [...faces], normals: [] });
    VertexData.ComputeNormals(data.positions, data.indices, data.normals);
    data.applyToMesh(mesh);
    mesh.isPickable = false;
    const paper = mesh.material = this.paperWith(name, picture as HTMLCanvasElement);
    this.dress.paper(mesh);
    this.sheets.add(mesh);
    this.changed = true;
    return {
      show: (isSeen) => mesh.setEnabled(isSeen),
      remove: () => {
        this.sheets.delete(mesh);
        this.changed = true;
        mesh.dispose();
        paper.dispose(false, true);
      },
    };
  }

  firstMet(way: Sight): Vector3 | null {
    // Copies of one model stand elsewhere than their mesh says.
    const alone = new Set([...this.shown].flatMap(({ meshes, isMany }) => (isMany ? [] : meshes)));
    const met = this.scene.pickWithRay(engineRay(way), (mesh) => alone.has(mesh))?.pickedPoint;
    return met ? Vector3.of(met) : null;
  }

  private stand(container: AssetContainer, name: string, at: Matrix): Standing {
    const node = new TransformNode(name, this.scene);
    const { rootNodes, animationGroups } = container.instantiateModelsToScene((part) => part, false, { doNotInstantiate: true });
    for (const group of animationGroups) group.dispose();
    for (const root of rootNodes) root.parent = node;
    engineMatrix(at).decomposeToTransformNode(node);
    const meshes = node.getChildMeshes();
    for (const mesh of meshes) {
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      if (hasShape(mesh)) this.dress.still(mesh);
    }
    return this.standing(node, { meshes, isMany: false });
  }

  private standAll(container: AssetContainer, name: string, places: readonly Matrix[]): Standing {
    const node = new TransformNode(name, this.scene);
    const { root, meshes } = modelAtAll(container, name, places, (mesh) => this.dress.still(mesh));
    if (root) root.parent = node;
    for (const mesh of meshes) mesh.freezeWorldMatrix();
    return this.standing(node, { meshes, isMany: true });
  }

  private standing(node: TransformNode, drawn: Drawn): Standing {
    const show = (isSeen: boolean) => {
      node.setEnabled(isSeen);
      if (isSeen) this.shown.add(drawn);
      else this.shown.delete(drawn);
      this.changed = true;
    };
    show(true);
    return {
      show,
      loosen: (part) => loosened(drawn.meshes.filter(hasShape)[part] as Mesh),
      remove: () => {
        show(false);
        node.dispose();
      },
    };
  }

  private paperWith(name: string, picture: HTMLCanvasElement): PBRMaterial {
    const texture = new DynamicTexture(name, picture, this.scene, true);
    texture.update(true);
    texture.hasAlpha = true;
    texture.anisotropicFilteringLevel = SHARPNESS;
    const material = new PBRMaterial(name, this.scene);
    material.albedoTexture = texture;
    material.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
    material.alphaCutOff = TORN;
    material.metallic = 0;
    material.roughness = 1;
    return material;
  }
}

const hasShape = (mesh: AbstractMesh): mesh is Mesh => mesh.getTotalVertices() > 0;

/** The parts of a model, in the order in which copies of it have them. */
function partsIn({ rootNodes }: AssetContainer): readonly ModelPart[] {
  return rootNodes.flatMap((root) => [root, ...root.getChildMeshes()]).filter((node): node is Mesh => node instanceof EngineMesh && hasShape(node)).map(partOf);
}

/** A mesh as what is drawn with it is told of it. */
export const partOf = (mesh: Mesh): ModelPart => ({
  local: Matrix.of(mesh.computeWorldMatrix(true)),
  corners: mesh.getVerticesData(VertexBuffer.PositionKind) ?? [],
  faces: mesh.getIndices() ?? [],
  notes: notesOn(mesh),
});

/** Lets the corners of a mesh be moved. */
export function loosened(mesh: Mesh): LoosePart {
  mesh.makeGeometryUnique();
  const numbers = MOVED.flatMap(({ kind, buffer, wide }) => {
    const made = mesh.getVerticesData(buffer, true, true);
    if (!made) return [];
    const now = Float32Array.from(made);
    mesh.setVerticesData(buffer, now, true, wide);
    return [{ kind, buffer, wide, made: Float32Array.from(made), now }];
  });
  // Babylon has just measured the mesh anew, as if it stood in the middle of the world.
  mesh.refreshBoundingInfo();
  // What moves goes further out than the finished shape, by which the viewer's sight of it is judged.
  mesh.alwaysSelectAsActiveMesh = true;
  const show = () => {
    for (const { buffer, now } of numbers) mesh.updateVerticesData(buffer, now);
  };
  return {
    numbers,
    show,
    settle: () => {
      for (const { made, now } of numbers) now.set(made);
      show();
      mesh.alwaysSelectAsActiveMesh = false;
    },
  };
}
