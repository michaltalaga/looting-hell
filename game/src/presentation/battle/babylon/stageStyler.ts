import { Color3, PBRMaterial, Texture, Vector3 } from "@babylonjs/core";
import type { AbstractMesh, BaseTexture, Material, Scene } from "@babylonjs/core";
import type { ArtStyle, StageStyling } from "./artStyle";
import { AS_MADE } from "./artStyle";
import { LightStepsPlugin } from "./lightSteps";

/** The outline's colour: ink, not quite black. */
const INK = Color3.FromHexString("#120c08");

/** The textures a material was made with, put back when a style that leaves it alone is chosen. */
interface AsMade {
  readonly albedo: BaseTexture | null;
  readonly bump: BaseTexture | null;
}

/**
 * Styles the stage by the names of its materials: a material named for a surface (`baked skin`, `textured plaster`;
 * the last word counts) wears the style's texture for it, mapped as its own texture was, without its bumps. Every
 * PBR material's light falls in the style's steps, and whatever stands on the board gets the style's outline.
 */
export class StageStyler implements StageStyling {
  private readonly scene: Scene;
  private readonly asMade = new Map<PBRMaterial, AsMade>();
  private readonly textures = new Map<string, Texture>();
  private style: ArtStyle = AS_MADE;
  private standing: readonly AbstractMesh[] = [];

  constructor(scene: Scene) {
    this.scene = scene;
  }

  use(style: ArtStyle): void {
    this.style = style;
    for (const material of this.asMade.keys()) this.dress(material);
    this.outline(this.standing);
  }

  refresh(standing: readonly AbstractMesh[]): void {
    this.standing = standing;
    // Models' own materials, which a model hung at a bone may share without their being in the scene's list.
    const materials = new Set<Material>([...this.scene.materials, ...standing.flatMap((mesh) => (mesh.material ? [mesh.material] : []))]);
    for (const material of materials) {
      if (!(material instanceof PBRMaterial) || this.asMade.has(material)) continue;
      this.asMade.set(material, { albedo: material.albedoTexture, bump: material.bumpTexture });
      this.dress(material);
    }
    this.outline(standing);
  }

  dispose(): void {
    for (const texture of this.textures.values()) texture.dispose();
    this.textures.clear();
  }

  private dress(material: PBRMaterial): void {
    const made = this.asMade.get(material) as AsMade;
    const file = this.style.textures[surfaceOf(material.name)];
    const own = made.albedo instanceof Texture ? made.albedo : null;
    material.albedoTexture = file && own ? this.texture(file, own) : made.albedo;
    material.bumpTexture = file && own ? null : made.bump;
    LightStepsPlugin.setSteps(material, this.style.lightSteps);
  }

  private outline(standing: readonly AbstractMesh[]): void {
    const width = this.style.outline;
    for (const mesh of standing) {
      mesh.renderOutline = width > 0;
      if (width <= 0) continue;
      // The outline is pushed out in the mesh's own units: a model scaled down needs it wider to stay this wide in metres.
      mesh.outlineWidth = width / meanScale(mesh);
      mesh.outlineColor = INK;
    }
  }

  /** A style's texture, from its address, sampled and repeated as the texture it stands in for. */
  private texture(file: string, own: Texture): Texture {
    const key = [file, own.uScale, own.vScale, own.invertY, own.coordinatesIndex].join("|");
    let texture = this.textures.get(key);
    if (!texture) {
      texture = new Texture(file, this.scene, { invertY: own.invertY, samplingMode: own.samplingMode, gammaSpace: true });
      texture.uScale = own.uScale;
      texture.vScale = own.vScale;
      texture.wrapU = own.wrapU;
      texture.wrapV = own.wrapV;
      texture.coordinatesIndex = own.coordinatesIndex;
      texture.anisotropicFilteringLevel = own.anisotropicFilteringLevel;
      this.textures.set(key, texture);
    }
    return texture;
  }
}

/** The surface a material is named for: the last word of its name. */
export function surfaceOf(materialName: string): string {
  return materialName.slice(materialName.lastIndexOf(" ") + 1);
}

/** How much a mesh is scaled in the world, on average over its three axes. */
function meanScale(mesh: AbstractMesh): number {
  const scale = new Vector3();
  mesh.computeWorldMatrix(true).decompose(scale);
  const mean = (Math.abs(scale.x) + Math.abs(scale.y) + Math.abs(scale.z)) / 3;
  return mean > 0 ? mean : 1;
}
