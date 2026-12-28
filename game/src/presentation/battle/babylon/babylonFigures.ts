import type { AssetContainer, Mesh, Scene } from "@babylonjs/core";
import { Color3, Material, Mesh as EngineMesh, PBRMaterial, VertexData } from "@babylonjs/core";
import type { BodyAsked, FigureEngine, FootSpot, Stuff, Surface } from "../../engine/figureEngine";
import type { Steps } from "../../figures/bitByBit";
import type { Body } from "../../figures/body";
import type { HeldModel, HeldPiece } from "../../figures/heldModel";
import { Matrix } from "../../space/matrix";
import { bakeBody } from "./bakedBody";
import { HeldMesh, heldModelOf } from "./heldMeshes";
import { InstanceBatch } from "./instanceBatch";
import { InstanceBatches } from "./instanceBatches";
import type { ModelLibrary } from "./modelLibrary";

/** Gives figures' meshes materials of its own, once each as its model loads: a body's, and what figures hold. */
export interface FighterDress {
  body(mesh: Mesh): void;
  held(mesh: Mesh): void;
  /** What is made while the game runs; as what is held, unless said. */
  made?(mesh: Mesh): void;
}

const AS_THE_MODEL: FighterDress = { body: () => {}, held: () => {} };

/** Draws figures with Babylon: everybody who wears the same mesh of the same body in one go, their bones read from a baked texture by the graphics card, so that the CPU does little for each. */
export class BabylonFigures implements FigureEngine {
  readonly footSpot: FootSpot | null;
  private readonly scene: Scene;
  private readonly library: ModelLibrary;
  private readonly dress: FighterDress;
  private readonly batches = new InstanceBatches();
  private readonly spots: InstanceBatch | null;

  /** `footSpot`: the spot of shadow laid under each figure; null where their shadows fall by themselves. */
  constructor(scene: Scene, library: ModelLibrary, dress: FighterDress = AS_THE_MODEL, footSpot: Mesh | null = null) {
    this.scene = scene;
    this.library = library;
    this.dress = dress;
    const spots = footSpot && new InstanceBatch(footSpot, { colours: false, settings: false });
    this.spots = spots;
    this.footSpot = spots && { wide: spots.mesh.getBoundingInfo().boundingBox.extendSize.x * 2, draw: (at) => spots.add(at) };
  }

  /** All that figures are drawn with, those not seen just now among it, but for the shadows under them. */
  get meshes(): readonly Mesh[] {
    return this.batches.meshes;
  }

  async bodyOf(asked: BodyAsked): Promise<Steps<Body>> {
    const { model, lent } = asked;
    const [container, lender] = await Promise.all([this.library.get(model), lent && this.library.get(lent.model)]);
    return this.baked(container, asked, lender);
  }

  async heldOf(model: string): Promise<HeldModel> {
    return heldModelOf(await this.library.get(model), (mesh) => this.dress.held(mesh), this.batches);
  }

  made(name: string, { corners, normals, faces }: Surface, { colour, rough, metal = 0, glow = [0, 0, 0] }: Stuff): HeldPiece {
    const data = new VertexData();
    data.positions = [...corners];
    data.normals = [...normals];
    data.indices = [...faces];
    const mesh = new EngineMesh(name, this.scene);
    data.applyToMesh(mesh);
    // As a model's mesh is, it is mirrored by itself, since copies of it can't be.
    mesh.scaling.z = -1;
    const material = new PBRMaterial(name, this.scene);
    material.albedoColor = new Color3(...colour);
    material.emissiveColor = new Color3(...glow);
    material.metallic = metal;
    material.roughness = rough;
    material.sideOrientation = Material.ClockWiseSideOrientation;
    mesh.material = material;
    const piece = new HeldMesh(mesh, { local: Matrix.Identity(), corners: [] }, this.batches);
    if (this.dress.made) this.dress.made(mesh);
    else this.dress.held(mesh);
    return piece;
  }

  begin(): void {
    this.spots?.begin();
    this.batches.begin();
  }

  finish(): void {
    this.spots?.finish();
    this.batches.finish();
  }

  dispose(): void {
    this.batches.dispose();
  }

  private *baked(container: AssetContainer, { model, clips, lent, rates, leftOut, spare, still }: BodyAsked, lender: AssetContainer | null): Steps<Body> {
    const body = yield* bakeBody(model, container, this.scene, clips, { lent: lent && lender && { groups: lender.animationGroups, after: lent.after }, rates, leftOut, spare, still, batches: this.batches });
    for (const { mesh } of body.parts) this.dress.body(mesh);
    return body;
  }
}
