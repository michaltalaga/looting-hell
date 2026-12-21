import { Color3, CreateGround, RawTexture, StandardMaterial, Texture } from "@babylonjs/core";
import type { Mesh, Scene, Vector3 } from "@babylonjs/core";

/** The textures the camp's ground is drawn with, by address: its colour and its bumps, where it has them, each tiling over a square this many metres wide. */
export interface GroundTextures {
  readonly colour: string;
  readonly bumps: string | null;
  readonly metres: number;
}

/** How far the ground reaches from the fire each way, in metres: past where the fog hides it, however low the camera looks. */
const GROUND_REACH = 400;
/**
 * The earth's colour, times the texture's own: dry, reddish ochre, as the painted camps' ground is. It stays dark enough
 * that the sky's and the Hellmouth's light leave room for the fire's: a material's light is capped before its texture
 * is applied, so a brighter tint would turn the ground round the fire yellow, not redder. The texture is read brighter instead.
 */
const EARTH_TINT = new Color3(0.4, 0.27, 0.19);
const EARTH_BRIGHTNESS = 1.15;
/** The earth's texture is turned this far, in radians, so the ruts in it don't run along the camp's rows. */
const EARTH_TURN = 0.55;
/**
 * Patches of darker and redder earth, so the texture's tiles don't show from afar: how wide one tile of patches is,
 * in metres, how many pixels across it is drawn in, how many patches cross it at each scale, and how strong they are.
 */
const PATCHES = { metres: 56, pixels: 128, scales: [3, 7, 16], weights: [0.55, 0.3, 0.15], strength: 1.3, redder: 0.3 } as const;
/** How much brighter the patches' texture is read than it is stored: a stored pixel can only darken, so this lifts the lightest patches over 1. */
const PATCHES_LIFT = 1.25;
/** How sharp the earth stays at a slant, as the camera mostly sees it. */
const ANISOTROPY = 8;
const CHANNELS = 4;
const OPAQUE = 255;

/** The camp's ground round the fire: textured earth in patches of darker and lighter, reaching out into the fog. */
export function campGround(scene: Scene, textures: GroundTextures, fire: Vector3): Mesh {
  const size = GROUND_REACH * 2;
  const ground = CreateGround("camp-ground", { width: size, height: size }, scene);
  ground.position.set(fire.x, 0, fire.z);
  ground.isPickable = false;
  const earth = new StandardMaterial("camp-ground", scene);
  earth.diffuseColor = EARTH_TINT;
  earth.specularColor = Color3.Black();
  earth.diffuseTexture = tiled(scene, textures.colour, size / textures.metres, true);
  earth.diffuseTexture.level = EARTH_BRIGHTNESS;
  if (textures.bumps) earth.bumpTexture = tiled(scene, textures.bumps, size / textures.metres, false);
  // The patches darken the lit earth, as a shadow map would.
  earth.lightmapTexture = patches(scene, size / PATCHES.metres);
  earth.useLightmapAsShadowmap = true;
  ground.material = earth;
  return ground;
}

/** A texture repeated this many times across the ground. */
function tiled(scene: Scene, url: string, repeats: number, isColour: boolean): Texture {
  // Colour is stored as sRGB; a bump map holds plain directions.
  const texture = new Texture(url, scene, { samplingMode: Texture.TRILINEAR_SAMPLINGMODE, gammaSpace: isColour });
  texture.uScale = repeats;
  texture.vScale = repeats;
  texture.anisotropicFilteringLevel = ANISOTROPY;
  texture.wAng = EARTH_TURN;
  return texture;
}

/** Soft patches, made pixel by pixel from noise that tiles: lighter and darker, the darker ones redder. */
function patches(scene: Scene, repeats: number): RawTexture {
  const size = PATCHES.pixels;
  const pixels = new Uint8Array(size * size * CHANNELS);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const noise = PATCHES.scales.reduce((sum, cells, octave) => sum + (PATCHES.weights[octave] ?? 0) * tilingNoise((x / size) * cells, (y / size) * cells, cells, octave), 0);
      // Noise of 0.5 leaves the earth as it is; more darkens it and makes it redder, less lightens it.
      const darker = noise - 0.5;
      const shade = 1 - PATCHES.strength * darker;
      const at = (y * size + x) * CHANNELS;
      pixels[at] = channel(shade / PATCHES_LIFT);
      pixels[at + 1] = channel((shade * (1 - PATCHES.redder * darker)) / PATCHES_LIFT);
      pixels[at + 2] = channel((shade * (1 - PATCHES.redder * darker * 2)) / PATCHES_LIFT);
      pixels[at + 3] = OPAQUE;
    }
  }
  // No mipmaps: a raw texture gets none made. The patches are soft enough not to shimmer without them.
  const texture = RawTexture.CreateRGBATexture(pixels, size, size, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  texture.name = "camp-ground-patches";
  texture.uScale = repeats;
  texture.vScale = repeats;
  texture.level = PATCHES_LIFT;
  return texture;
}

const channel = (share: number): number => Math.round(OPAQUE * Math.min(1, Math.max(0, share)));

/** Smooth noise from 0 to 1 over a grid of `cells` by `cells` that wraps round, so its picture tiles. */
function tilingNoise(x: number, y: number, cells: number, seed: number): number {
  const left = Math.floor(x);
  const top = Math.floor(y);
  const across = smooth(x - left);
  const down = smooth(y - top);
  const corner = (dx: number, dy: number) => latticeValue((left + dx) % cells, (top + dy) % cells, seed);
  const upper = corner(0, 0) + (corner(1, 0) - corner(0, 0)) * across;
  const lower = corner(0, 1) + (corner(1, 1) - corner(0, 1)) * across;
  return upper + (lower - upper) * down;
}

const smooth = (share: number): number => share * share * (3 - 2 * share);

/** A value from 0 to 1 for a point of the grid, the same every time. */
function latticeValue(column: number, row: number, seed: number): number {
  let hash = Math.imul(column, 374_761_393) ^ Math.imul(row, 668_265_263) ^ Math.imul(seed + 1, 2_246_822_519);
  hash = Math.imul(hash ^ (hash >>> 13), 1_274_126_177);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}
