import { PBRMaterial, VertexData } from "@babylonjs/core";
import type { BaseTexture, Material, Mesh } from "@babylonjs/core";
import type { PropKind } from "../../../../domain/model/battlefield";
import { planarMapped } from "../planarMapping";
import type { SurfaceName } from "../shapeBuilder";
import type { SceneryLook } from "../surfaceLook";
import type { PixelMaterials } from "./pixelMaterials";

/** Kinds whose stone is one big rock, not a wall of blocks. */
const WHOLE_STONE_KINDS: ReadonlySet<PropKind> = new Set(["rock"]);
const STONE = "stone";
const WHOLE_STONE = "boulder";

/** Scenery in pixel tiles: every material a model names is a tile laid flat on its faces, in metres; a model with a picture of its own keeps it. */
export class PixelSurfaces implements SceneryLook {
  private readonly materials: PixelMaterials;

  constructor(materials: PixelMaterials) {
    this.materials = materials;
  }

  material(surface: SurfaceName, glow: string | null): Material {
    return this.materials.surface(surface, glow);
  }

  dress(mesh: Mesh, kind: PropKind): void {
    const picture = pictureOf(mesh.material);
    if (picture) {
      mesh.material = this.materials.painted(mesh.name, picture);
      return;
    }
    const name = mesh.material?.name ?? "";
    // Mapped in the model's own space, in metres; the copy gets geometry of its own, leaving the loaded model's alone.
    const mapped = planarMapped(VertexData.ExtractFromMesh(mesh), mesh.computeWorldMatrix(true));
    mesh.geometry?.releaseForMesh(mesh);
    mapped.applyToMesh(mesh);
    mesh.material = this.materials.surface(name === STONE && WHOLE_STONE_KINDS.has(kind) ? WHOLE_STONE : name);
  }
}

/** The picture a model's material is drawn with, if it has one. */
function pictureOf(material: Material | null): BaseTexture | null {
  return material instanceof PBRMaterial ? material.albedoTexture : null;
}
