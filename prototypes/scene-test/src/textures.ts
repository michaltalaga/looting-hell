// The street's materials. Their textures are generated once at build time
// (scripts/bake-textures.mjs, from src/bake/) and only downloaded here.

import { Color3, PBRMaterial, Scene, Texture } from "@babylonjs/core";
import { SURFACE_NAMES, type ShippedMap, type SurfaceName, surfaceFile } from "./surfaceFiles";

/**
 * Lights a single material can take into account. WebGPU caps this at 8; the
 * braziers are packed into one clustered light, so materials see only ~4.
 */
export const MAX_LIGHTS = 8;

const BAKED_TEXTURE_URL = "baked/textures/";
const TEXTURE_ANISOTROPY = 8;

export interface MaterialSet {
  stone: PBRMaterial;
  plaster: PBRMaterial;
  wood: PBRMaterial;
  cobble: PBRMaterial;
  metal: PBRMaterial;
  skyline: PBRMaterial;
  all: PBRMaterial[];
  /** Every loaded texture, so quality presets can change filtering. */
  textures: Texture[];
}

interface LoadedSurface {
  material: PBRMaterial;
  textures: Texture[];
}

/** Downloads one baked map. Resolves once it is on the GPU, with mipmaps. */
function loadMap(scene: Scene, surface: SurfaceName, map: ShippedMap): Promise<Texture> {
  const url = BAKED_TEXTURE_URL + surfaceFile(surface, map);
  return new Promise((resolve, reject) => {
    const texture = new Texture(url, scene, {
      invertY: false,
      samplingMode: Texture.TRILINEAR_SAMPLINGMODE,
      // Colour is stored in sRGB; normals are plain vectors.
      gammaSpace: map === "albedo",
      onLoad: () => resolve(texture),
      onError: (message) => reject(new Error(`Could not load ${url}: ${message ?? "unknown error"}`)),
    });
    texture.name = `${surface}-${map}`;
    texture.wrapU = Texture.WRAP_ADDRESSMODE;
    texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = TEXTURE_ANISOTROPY;
  });
}

/** Rough, non-metallic surface with colour and normal maps. */
function surfaceMaterial(scene: Scene, name: SurfaceName, albedo: Texture, normal: Texture): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  m.albedoTexture = albedo;
  m.bumpTexture = normal;
  m.metallic = 0;
  m.roughness = 1;
  m.maxSimultaneousLights = MAX_LIGHTS;
  return m;
}

async function loadSurface(scene: Scene, name: SurfaceName): Promise<LoadedSurface> {
  const [albedo, normal] = await Promise.all([loadMap(scene, name, "albedo"), loadMap(scene, name, "normal")]);
  return { material: surfaceMaterial(scene, name, albedo, normal), textures: [albedo, normal] };
}

async function loadSurfaces(scene: Scene): Promise<Record<SurfaceName, LoadedSurface>> {
  const loaded = await Promise.all(SURFACE_NAMES.map(async (name) => [name, await loadSurface(scene, name)] as const));
  return Object.fromEntries(loaded) as Record<SurfaceName, LoadedSurface>;
}

export async function createMaterials(scene: Scene, onProgress: (msg: string) => void): Promise<MaterialSet> {
  onProgress("Laying the cobblestones…");
  const started = performance.now();
  const surfaces = await loadSurfaces(scene);
  console.info(`[textures] loaded in ${Math.round(performance.now() - started)} ms`);

  const metal = new PBRMaterial("metal", scene);
  metal.albedoColor = new Color3(0.16, 0.15, 0.14);
  metal.metallic = 0.85;
  metal.roughness = 0.45;
  metal.maxSimultaneousLights = MAX_LIGHTS;

  // Distant silhouettes: untextured and darker; fog does the rest.
  const skyline = new PBRMaterial("skyline", scene);
  skyline.albedoColor = new Color3(0.1, 0.095, 0.09);
  skyline.metallic = 0;
  skyline.roughness = 0.95;
  skyline.maxSimultaneousLights = MAX_LIGHTS;

  const { stone, plaster, wood, cobble } = surfaces;
  return {
    stone: stone.material,
    plaster: plaster.material,
    wood: wood.material,
    cobble: cobble.material,
    metal,
    skyline,
    all: [stone.material, plaster.material, wood.material, cobble.material, metal, skyline],
    textures: SURFACE_NAMES.flatMap((name) => surfaces[name].textures),
  };
}
