// Procedural PBR textures (colour, normal, roughness), generated at load time so
// the test needs no texture files. Each texture tiles seamlessly.

import { Constants, PBRMaterial, RawTexture, Scene, Texture, Color3 } from "@babylonjs/core";
import {
  clamp01,
  fbm,
  fbmAniso,
  hash2,
  lerp,
  makeRng,
  smoothstep,
  voronoi,
  type VoronoiResult,
} from "./noise";

/**
 * Lights a single material can take into account. WebGPU caps this at 8; the
 * braziers are packed into one clustered light, so materials see only ~4.
 */
export const MAX_LIGHTS = 8;

interface Sample {
  h: number;
  r: number;
  g: number;
  b: number;
  rough: number;
}

interface TexData {
  size: number;
  albedo: Uint8Array;
  normal: Uint8Array;
  orm: Uint8Array;
}

type Sampler = (u: number, v: number, s: Sample) => void;

function toByte(x: number): number {
  return Math.round(clamp01(x) * 255);
}

/**
 * Runs a sampler over every pixel and derives a tangent-space normal map from
 * the height channel. tileMeters is how much world space one tile covers and
 * reliefMeters how deep a height of 1 is, so normals don't depend on resolution.
 */
function generate(size: number, tileMeters: number, reliefMeters: number, sampler: Sampler): TexData {
  const n = size * size;
  const height = new Float32Array(n);
  const albedo = new Uint8Array(n * 4);
  const orm = new Uint8Array(n * 4);
  const normal = new Uint8Array(n * 4);
  const s: Sample = { h: 0, r: 0, g: 0, b: 0, rough: 1 };

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      sampler((x + 0.5) / size, v, s);
      const i = y * size + x;
      height[i] = s.h;
      const o = i * 4;
      albedo[o] = toByte(s.r);
      albedo[o + 1] = toByte(s.g);
      albedo[o + 2] = toByte(s.b);
      albedo[o + 3] = 255;
      orm[o] = 255; // ambient occlusion: none baked in here
      orm[o + 1] = toByte(s.rough);
      orm[o + 2] = 0; // not metallic
      orm[o + 3] = 255;
    }
  }

  const k = reliefMeters / (2 * (tileMeters / size));
  for (let y = 0; y < size; y++) {
    const yu = ((y - 1 + size) % size) * size;
    const yd = ((y + 1) % size) * size;
    const row = y * size;
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const sx = (height[row + xr] - height[row + xl]) * k;
      const sy = (height[yd + x] - height[yu + x]) * k;
      const inv = 1 / Math.sqrt(sx * sx + sy * sy + 1);
      const o = (row + x) * 4;
      normal[o] = toByte(-sx * inv * 0.5 + 0.5);
      normal[o + 1] = toByte(-sy * inv * 0.5 + 0.5);
      normal[o + 2] = toByte(inv * 0.5 + 0.5);
      normal[o + 3] = 255;
    }
  }
  return { size, albedo, normal, orm };
}

// ---------------------------------------------------------------- samplers

/** Wet cobblestones with mud in the gaps and a few puddles. Tile: 3 m. */
function cobbleSampler(seed: number): Sampler {
  const vr: VoronoiResult = { f1: 0, f2: 0, id: 0 };
  return (u, v, s) => {
    voronoi(u, v, 20, seed, 0.9, vr);
    const edge = vr.f2 - vr.f1;
    const stone = smoothstep(0.02, 0.24, edge);
    const c1 = hash2(vr.id, 3, seed);
    const c2 = hash2(vr.id, 9, seed);
    const detail = fbm(u, v, 32, 3, seed + 5);
    const large = fbm(u, v, 4, 3, seed + 11);
    const puddle = smoothstep(0.6, 0.66, fbm(u, v, 3, 4, seed + 23));
    const gap = 1 - smoothstep(0.01, 0.08, edge);

    let h = Math.sqrt(stone) * (0.72 + 0.28 * c1) + (detail - 0.5) * 0.12 * stone;
    h = lerp(h, 0.6, puddle * 0.85);

    const tone = (0.72 + 0.45 * c1) * (0.85 + 0.3 * detail) * (0.8 + 0.4 * large);
    let r = lerp(0.4, 0.44, c2) * tone;
    let g = lerp(0.38, 0.39, c2) * tone;
    let b = lerp(0.37, 0.33, c2) * tone;
    r = lerp(r, 0.12, gap);
    g = lerp(g, 0.1, gap);
    b = lerp(b, 0.085, gap);
    const wet = 1 - 0.5 * puddle;

    s.h = h;
    s.r = r * wet;
    s.g = g * wet;
    s.b = b * wet;
    s.rough = lerp(lerp(0.78 - 0.2 * detail, 0.95, gap), 0.05, puddle);
  };
}

/** Rough-cut stone blocks with mortar and soot streaks. Tile: 2 m. */
function stoneSampler(seed: number): Sampler {
  const rows = 7;
  const rng = makeRng(seed);
  const rowCuts: number[][] = [];
  for (let r = 0; r < rows; r++) {
    const count = 3 + Math.floor(rng() * 3);
    const offset = rng();
    const cuts: number[] = [];
    for (let k = 0; k < count; k++) cuts.push((offset + (k + (rng() - 0.5) * 0.5) / count + 1) % 1);
    cuts.sort((a, b) => a - b);
    rowCuts.push(cuts);
  }
  return (u, v, s) => {
    const rv = v * rows;
    const row = Math.floor(rv) % rows;
    const fy = rv - Math.floor(rv);
    const cuts = rowCuts[row];
    let k = cuts.length - 1;
    for (let i = 0; i < cuts.length; i++) {
      if (u < cuts[i]) {
        k = i - 1;
        break;
      }
    }
    const start = k >= 0 ? cuts[k] : cuts[cuts.length - 1] - 1;
    const end = k + 1 < cuts.length ? cuts[k + 1] : cuts[0] + 1;
    const block = row * 16 + (k < 0 ? cuts.length - 1 : k);

    const ex = Math.min(u - start, end - u) * 2;
    const ey = Math.min(fy, 1 - fy) * (2 / rows);
    const e = Math.min(ex, ey);
    const mortar = 1 - smoothstep(0.006, 0.02, e);
    const bevel = smoothstep(0, 0.05, e);
    const chips = fbm(u, v, 16, 4, seed + 3);
    const pits = smoothstep(0.62, 0.7, fbm(u, v, 24, 3, seed + 9));
    const rb = hash2(block, 1, seed);
    const rb2 = hash2(block, 2, seed);

    let h = bevel * (0.8 + 0.2 * chips) + (rb - 0.5) * 0.08 - pits * 0.15;
    h = lerp(h, 0, mortar);

    const tone = (0.78 + 0.4 * rb) * (0.8 + 0.35 * chips) * (1 - 0.3 * pits);
    let r = 0.47 * tone * lerp(0.95, 1.06, rb2);
    let g = 0.44 * tone;
    let b = 0.4 * tone * lerp(1.05, 0.9, rb2);
    const streak = smoothstep(0.5, 0.85, fbmAniso(u, v, 4, 1, 3, seed + 21));
    const soot = 1 - 0.3 * streak * (0.6 + 0.4 * fbm(u, v, 3, 2, seed + 30));
    r = lerp(r * soot, 0.24, mortar);
    g = lerp(g * soot, 0.225, mortar);
    b = lerp(b * soot, 0.2, mortar);

    s.h = h;
    s.r = r;
    s.g = g;
    s.b = b;
    s.rough = lerp(0.8 + 0.12 * chips, 0.95, mortar);
  };
}

/** Dirty lime plaster with cracks and fallen patches showing brick. Tile: 2 m. */
function plasterSampler(seed: number): Sampler {
  const vr: VoronoiResult = { f1: 0, f2: 0, id: 0 };
  return (u, v, s) => {
    const n = fbm(u, v, 6, 5, seed);
    const fine = fbm(u, v, 48, 2, seed + 4);
    const stain = smoothstep(0.5, 0.85, fbm(u, v, 3, 4, seed + 8));
    const spall = smoothstep(0.62, 0.66, fbm(u, v, 4, 4, seed + 15));
    voronoi(u, v, 7, seed + 2, 1, vr);
    const crackLine = 1 - smoothstep(0, 0.012, vr.f2 - vr.f1);
    const crack = crackLine * smoothstep(0.5, 0.6, fbm(u, v, 5, 3, seed + 40)) * (1 - spall);

    // Brick courses behind the plaster: 8 bricks across, 28 courses per tile.
    const by = v * 28;
    const course = Math.floor(by);
    const bx = u * 8 + (course % 2) * 0.5;
    const fx = bx - Math.floor(bx);
    const fyb = by - course;
    const brickEdge = Math.min(Math.min(fx, 1 - fx) * 0.25, Math.min(fyb, 1 - fyb) * 0.071);
    const onBrick = smoothstep(0.004, 0.01, brickEdge);
    const br = hash2(Math.floor(bx) % 8, course % 28, seed);

    const pt = (0.85 + 0.25 * n) * (1 - 0.35 * stain) * (1 - 0.55 * crack);
    const brickTone = 0.8 + 0.4 * br;
    const r = lerp(0.62 * pt, lerp(0.3, 0.44 * brickTone, onBrick), spall);
    const g = lerp(0.56 * pt, lerp(0.28, 0.21 * brickTone, onBrick), spall);
    const b = lerp(0.45 * pt, lerp(0.25, 0.15 * brickTone, onBrick), spall);
    const hPlaster = 0.75 + 0.1 * n + 0.05 * fine - 0.3 * crack;
    const hBrick = 0.15 + 0.15 * onBrick;

    s.h = lerp(hPlaster, hBrick, spall);
    s.r = r;
    s.g = g;
    s.b = b;
    s.rough = lerp(0.9, 0.85, spall);
  };
}

/** Weathered, partly charred planks. Grain runs along u. Tile: 2 m. */
function woodSampler(seed: number): Sampler {
  const planks = 8;
  return (u, v, s) => {
    const pv = v * planks;
    const pi = Math.floor(pv) % planks;
    const fyp = pv - Math.floor(pv);
    const pr = hash2(pi, 5, seed);
    const seam = 1 - smoothstep(0, 0.05, Math.min(fyp, 1 - fyp));
    const grain = fbmAniso(u, v, 2, 48, 4, seed + 3 + pi);
    const rings = 0.5 + 0.5 * Math.sin((grain * 14 + v * 60) * Math.PI);
    const charred = smoothstep(0.38, 0.75, fbm(u, v, 5, 4, seed + 9)) * 0.9;

    const t = (0.75 + 0.35 * pr) * (0.8 + 0.3 * rings);
    s.r = lerp(0.36 * t, 0.06, charred) * (1 - 0.6 * seam);
    s.g = lerp(0.25 * t, 0.052, charred) * (1 - 0.6 * seam);
    s.b = lerp(0.17 * t, 0.045, charred) * (1 - 0.6 * seam);
    s.h = 0.6 + 0.25 * rings * (1 - charred) + 0.1 * grain - 0.5 * seam;
    s.rough = lerp(0.72, 0.93, charred);
  };
}

// ---------------------------------------------------------------- materials

export interface MaterialSet {
  stone: PBRMaterial;
  plaster: PBRMaterial;
  wood: PBRMaterial;
  cobble: PBRMaterial;
  metal: PBRMaterial;
  skyline: PBRMaterial;
  all: PBRMaterial[];
  /** Every generated texture, so quality presets can change filtering. */
  textures: Texture[];
}

function rawTexture(scene: Scene, name: string, data: Uint8Array, size: number, gamma: boolean): RawTexture {
  const t = new RawTexture(
    data,
    size,
    size,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
  );
  t.name = name;
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.gammaSpace = gamma;
  t.anisotropicFilteringLevel = 8;
  return t;
}

function texturedMaterial(scene: Scene, name: string, data: TexData, textures: Texture[]): PBRMaterial {
  const m = new PBRMaterial(name, scene);
  const albedo = rawTexture(scene, `${name}-albedo`, data.albedo, data.size, true);
  const normal = rawTexture(scene, `${name}-normal`, data.normal, data.size, false);
  const orm = rawTexture(scene, `${name}-orm`, data.orm, data.size, false);
  textures.push(albedo, normal, orm);
  m.albedoTexture = albedo;
  m.bumpTexture = normal;
  m.metallicTexture = orm;
  m.useRoughnessFromMetallicTextureGreen = true;
  m.useMetallnessFromMetallicTextureBlue = true;
  m.useAmbientOcclusionFromMetallicTextureRed = false;
  m.metallic = 1;
  m.roughness = 1;
  m.maxSimultaneousLights = MAX_LIGHTS;
  return m;
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));

export async function createMaterials(scene: Scene, onProgress: (msg: string) => void): Promise<MaterialSet> {
  const textures: Texture[] = [];
  const t0 = performance.now();

  onProgress("Laying the cobblestones…");
  await nextFrame();
  const cobble = texturedMaterial(scene, "cobble", generate(1024, 3, 0.035, cobbleSampler(11)), textures);

  onProgress("Cutting stone…");
  await nextFrame();
  const stone = texturedMaterial(scene, "stone", generate(1024, 2, 0.03, stoneSampler(23)), textures);

  onProgress("Plastering walls…");
  await nextFrame();
  const plaster = texturedMaterial(scene, "plaster", generate(512, 2, 0.015, plasterSampler(37)), textures);

  onProgress("Charring timber…");
  await nextFrame();
  const wood = texturedMaterial(scene, "wood", generate(512, 2, 0.01, woodSampler(41)), textures);

  console.info(`[textures] generated in ${Math.round(performance.now() - t0)} ms`);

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

  return {
    stone,
    plaster,
    wood,
    cobble,
    metal,
    skyline,
    all: [stone, plaster, wood, cobble, metal, skyline],
    textures,
  };
}
