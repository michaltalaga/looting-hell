import { Color3, PBRMaterial, Texture, VertexData } from "@babylonjs/core";
import type { Material, Mesh, Scene } from "@babylonjs/core";
import type { LiquidKind, PropKind } from "../../../domain/model/battlefield";
import { MAX_LIGHTS, takeLights } from "./lightCap";
import { LiquidMaterials } from "./liquid/liquidMaterials";
import { planarMapped } from "./planarMapping";
import type { SurfaceName } from "./shapeBuilder";
import type { SurfaceLook } from "./surfaceLook";
import type { SurfaceTexture, TextureMap } from "./surfaceTextures";
import { SURFACE_TEXTURES, textureFile } from "./surfaceTextures";

/** How sharp textures stay when seen at a slant, as walls and roofs mostly are. */
const ANISOTROPY = 8;

/** The texture a surface is drawn with, and the colour it is tinted (white keeps the texture's own colour). */
interface TexturedSurface {
  readonly texture: SurfaceTexture;
  readonly tint: string;
}

/**
 * The surfaces drawn with textures, by name: a stand-in's surface, or the name of a model's own material
 * (the pipeline names them so). Three kinds of wood share one texture, tinted darker or lighter.
 */
const TEXTURED: ReadonlyMap<string, TexturedSurface> = new Map([
  ["plaster", { texture: "plaster", tint: "#ffffff" }],
  ["stone", { texture: "stone", tint: "#ffffff" }],
  ["roof", { texture: "roof", tint: "#ffffff" }],
  ["wood", { texture: "wood", tint: "#ffffff" }],
  ["timber", { texture: "wood", tint: "#b8aca0" }],
  ["dark_wood", { texture: "wood", tint: "#8c8278" }],
  ["thatch", { texture: "thatch", tint: "#ffffff" }],
]);

/** The kinds of ground patch drawn with textures. */
const TEXTURED_GROUND: ReadonlyMap<string, TexturedSurface> = new Map([
  // The board's own ground: the earth's texture, coloured by the board's ground colour in the ground's vertices.
  ["ground", { texture: "earth", tint: "#ffffff" }],
  ["road", { texture: "cobble", tint: "#9a9088" }],
  ["grass", { texture: "grass", tint: "#ffffff" }],
  // A house's floor, coloured in the ground's vertices too.
  ["planks", { texture: "wood", tint: "#ffffff" }],
]);

/** Props built by hand, of masonry and woodwork, get textures; rocks and trees keep their own look. */
const DRESSED_KINDS: ReadonlySet<PropKind> = new Set(["building", "wall", "furniture"]);
/** Straw is straw on anything, a haystack or a well's little roof as much as a house. */
const DRESSED_ANYWHERE: ReadonlySet<string> = new Set(["thatch"]);

/**
 * Textured surfaces, like the scene test's street: plaster, stone, wood, roof tiles and cobbles made by `tools/textures`.
 * Surfaces it has no texture for are drawn by the plain look it is given.
 */
export class TexturedSurfaces implements SurfaceLook {
  private readonly scene: Scene;
  private readonly folder: string;
  private readonly plain: SurfaceLook;
  private readonly liquids: LiquidMaterials;
  private readonly textures = new Map<string, Texture>();
  private readonly materials = new Map<string, PBRMaterial>();

  /** `folder` is where the texture files are served, such as `/textures/surfaces`. */
  constructor(scene: Scene, folder: string, plain: SurfaceLook) {
    this.scene = scene;
    this.folder = folder;
    this.plain = plain;
    this.liquids = new LiquidMaterials(scene);
  }

  material(surface: SurfaceName, glow: string | null): Material {
    return this.textured(surface) ?? this.plain.material(surface, glow);
  }

  dress(mesh: Mesh, kind: PropKind): void {
    const name = mesh.material?.name ?? "";
    const material = DRESSED_KINDS.has(kind) || DRESSED_ANYWHERE.has(name) ? this.textured(name) : null;
    if (!material) return;
    // Mapped in the model's own space, in metres; the copy gets geometry of its own, leaving the loaded model's alone.
    const mapped = planarMapped(VertexData.ExtractFromMesh(mesh), mesh.computeWorldMatrix(true));
    mesh.geometry?.releaseForMesh(mesh);
    mapped.applyToMesh(mesh);
    mesh.material = material;
  }

  liquid(kind: LiquidKind): Material {
    return this.liquids.of(kind);
  }

  ground(kind: string): Material | null {
    const surface = TEXTURED_GROUND.get(kind);
    return surface ? this.made(`ground ${kind}`, surface) : null;
  }

  private textured(name: string): PBRMaterial | null {
    const surface = TEXTURED.get(name);
    return surface ? this.made(name, surface) : null;
  }

  /** The material of this name, made the first time it is asked for. */
  private made(name: string, surface: TexturedSurface): PBRMaterial {
    let material = this.materials.get(name);
    if (!material) {
      material = new PBRMaterial(`textured ${name}`, this.scene);
      material.albedoTexture = this.texture(surface.texture, "albedo");
      material.bumpTexture = this.texture(surface.texture, "normal");
      material.albedoColor = Color3.FromHexString(surface.tint);
      material.metallic = 0;
      material.roughness = 1;
      takeLights(material, MAX_LIGHTS);
      material.backFaceCulling = false;
      this.materials.set(name, material);
    }
    return material;
  }

  private texture(texture: SurfaceTexture, map: TextureMap): Texture {
    const key = textureFile(texture, map);
    let loaded = this.textures.get(key);
    if (!loaded) {
      // Colour is stored as sRGB; a normal map holds plain directions.
      loaded = new Texture(`${this.folder}/${key}`, this.scene, { samplingMode: Texture.TRILINEAR_SAMPLINGMODE, gammaSpace: map === "albedo" });
      // Texture coordinates are in metres: one texture covers its square of the world.
      loaded.uScale = 1 / SURFACE_TEXTURES[texture].metres;
      loaded.vScale = loaded.uScale;
      loaded.anisotropicFilteringLevel = ANISOTROPY;
      this.textures.set(key, loaded);
    }
    return loaded;
  }
}
