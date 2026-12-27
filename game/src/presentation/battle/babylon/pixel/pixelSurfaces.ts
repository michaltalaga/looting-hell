import { PBRMaterial, VertexData } from "@babylonjs/core";
import type { BaseTexture, Material, Mesh } from "@babylonjs/core";
import type { LiquidKind, PropKind } from "../../../../domain/model/battlefield";
import { planarMapped } from "../planarMapping";
import type { SurfaceName } from "../shapeBuilder";
import type { SceneryLook } from "../surfaceLook";
import type { PixelMaterials } from "./pixelMaterials";

/** Kinds whose stone is one big rock, not a wall of blocks. */
const WHOLE_STONE_KINDS: ReadonlySet<PropKind> = new Set(["rock"]);
const STONE = "stone";
const WHOLE_STONE = "boulder";
/** A picture this many points across or fewer was made for pixels; a finer one for smooth 3D. */
const PIXEL_PICTURE = 256;

/** Scenery in pixel tiles: every material a model names is a tile laid flat on its faces, in metres; a model with a picture of its own keeps it, brought to a few colours if it was made for smooth 3D. */
export class PixelSurfaces implements SceneryLook {
  private readonly materials: PixelMaterials;

  constructor(materials: PixelMaterials) {
    this.materials = materials;
  }

  material(surface: SurfaceName, glow: string | null): Material {
    return this.materials.surface(surface, glow);
  }

  liquid(kind: LiquidKind): Material {
    return this.materials.liquid(kind);
  }

  dress(mesh: Mesh, kind: PropKind): void {
    if (keepsPicture(mesh, this.materials)) return;
    const name = mesh.material?.name ?? "";
    // Mapped in the model's own space, in metres; the copy gets geometry of its own, leaving the loaded model's alone.
    const mapped = planarMapped(VertexData.ExtractFromMesh(mesh), mesh.computeWorldMatrix(true));
    mesh.geometry?.releaseForMesh(mesh);
    mapped.applyToMesh(mesh);
    mesh.material = this.materials.surface(name === STONE && WHOLE_STONE_KINDS.has(kind) ? WHOLE_STONE : name);
  }
}

/** Draws a mesh as parchment, written and printed on, with the picture it has. */
export function asParchment(mesh: Mesh, materials: PixelMaterials): void {
  const { picture } = picturesOf(mesh.material);
  if (picture) mesh.material = materials.parchment(mesh.name, picture);
}

/** Draws a mesh with the picture its model brings, if it brings one, brought to a few colours if it was made for smooth 3D, and lit as scenery or as fighters are; says whether it did. */
export function keepsPicture(mesh: Mesh, materials: PixelMaterials, lit: "painted" | "figure" = "painted"): boolean {
  const { picture, glow } = picturesOf(mesh.material);
  if (!picture) return false;
  // By the picture, as meshes of different models may have one name.
  const name = picture.uniqueId.toString();
  mesh.material = picture.getSize().width > PIXEL_PICTURE ? materials.stepped(name, picture, glow) : materials[lit](name, picture);
  return true;
}

/** The picture a model's material is drawn with, and that of what shines on it, if it has them. */
function picturesOf(material: Material | null): { readonly picture: BaseTexture | null; readonly glow: BaseTexture | null } {
  return material instanceof PBRMaterial ? { picture: material.albedoTexture, glow: material.emissiveTexture } : { picture: null, glow: null };
}
