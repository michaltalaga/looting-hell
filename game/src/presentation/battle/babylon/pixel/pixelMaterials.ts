import type { BaseTexture, Scene } from "@babylonjs/core";
import { Color3, Constants, RawTexture, ShaderMaterial, Texture } from "@babylonjs/core";
import type { LiquidKind } from "../../../../domain/model/scenery";
import { COVERS } from "../../ground/groundCover";
import { WIND } from "../wind/looseCloth";
import type { LandTexture, PixelLand } from "./pixelLand";
import { landTexture, LEVEL_LAND } from "./pixelLand";
import type { PixelLight } from "./pixelLight";
import { LIQUID_ATTRIBUTES, pixelLiquid } from "./pixelLiquid";
import type { PixelKind, Tones } from "./pixelShaders";
import { alphaOf, KIND, LIGHT_GLSL, OKLAB_GLSL, PRESSED_FRAGMENT, PRESSED_VERTEX, SHINES_BELOW, SOLID_VERTEX, tonesGlsl } from "./pixelShaders";
import { TEXELS_GLSL } from "./pixelTexels";
import { TILE_SIZE } from "./pixelTile";
import { COVER_TILES, PLAIN_SURFACE, SURFACE_ALIASES, SURFACE_TILES } from "./pixelTiles";

/** Texels of a tile to a metre: about as many as the picture has pixels, so a texel is a pixel. */
export const TEXELS_PER_METRE = 24;

/** The light on fighters: a dark side, their own colours, and a lit edge. */
const FIGURE_TONES: Tones = [
  [-2, -0.115, 0.012, -0.012],
  [-0.06, 0, 0, 0],
  [0.74, 0.055, -0.002, 0.012],
];
/** The light on scenery: one step more, so a house's sides and roof differ. */
const SCENERY_TONES: Tones = [
  [-2, -0.13, 0.008, -0.02],
  [-0.1, -0.055, 0.004, -0.008],
  [0.36, 0, 0, 0],
  [0.72, 0.05, -0.002, 0.012],
];
/** Colours darker than this lightness (Oklab) are marks, such as an eye or a belt's edge: light leaves them alone. */
const DARKEST_LIT = 0.215;
/** How many halvings coarser than a point a picture made for smooth 3D is read: as coarse as a whole art pixel, so that it holds still while the camera moves. */
const SOFTER = 2;
/** The steps its colours are brought to, in Oklab, those of hue so small that greys don't part into green and pink; and how bright a point of its glow must be to shine. */
const COLOUR_STEP = { light: 0.075, hue: 0.01 } as const;
const SHINING = 0.45;
/** Parchment, in Oklab: at least this light, and its hue this near to that. What is on it is seen faintly from the first share of an art pixel on, and plainly from the second. */
const PARCHMENT = { light: 0.58, hue: [0.008, 0.058], near: 0.034 } as const;
const DRAWN = { faint: 0.12, plain: 0.5 } as const;
/** The names of materials that shine by themselves, each in its colour. */
const GLOWING: Readonly<Record<string, string>> = { flame: "#ff8a24", lamp_glass: "#ffd27a", glow: "#ffcf70", lit_window: "#ffc861", red_window: "#ff5a2a", soul: "#8ff0d0" };

/** What a picture not made for pixels takes: from how opaque on there is something, and a colour brought to its steps. */
const STEP_GLSL = `const float CUT = 0.5;
      const vec3 STEP = vec3(${COLOUR_STEP.light.toFixed(3)}, ${COLOUR_STEP.hue.toFixed(3)}, ${COLOUR_STEP.hue.toFixed(3)});
      vec3 inSteps(vec3 lab) { return floor(lab / STEP + 0.5) * STEP; }`;

const ATTRIBUTES = ["position", "normal", "uv", WIND];
const UNIFORMS = ["world", "viewProjection", "sun", "slant", "night", "time", "lampCount", "lamps", "lampTints", "across"];

/** How a solid's own colour is found, before light falls on it, and what it is. */
interface Paint {
  readonly name: string;
  readonly kind: PixelKind;
  readonly tones: Tones;
  readonly declare: string;
  /** GLSL functions that finding the colour takes, if any; they may use the colour conversions. */
  readonly helpers?: string;
  /** Whether its sheets are seen from both sides, as a tent's cloth is: light then falls on the side the viewer sees, whichever way its normals point. */
  readonly bothSides?: boolean;
  /** GLSL that gives the point's colour as sRGB, and how opaque it is: what is less so than SHINES_BELOW shines by itself. */
  readonly colour: string;
}

/**
 * Makes the materials of the pixel board. Each writes flat colours, light in hard steps, and what the point
 * belongs to in its alpha; the picture turns points into pixels. All of them share one light.
 */
export class PixelMaterials {
  /** What presses a thing flat onto the ground, for its shadow. */
  readonly pressed: ShaderMaterial;
  /** How many points the picture has along an art pixel's side: by it, a line comes out a pixel wide, and a tile as a whole pixel shows it. */
  pointsAcross = 1;
  private readonly scene: Scene;
  private readonly light: PixelLight;
  private readonly made = new Map<string, ShaderMaterial>();
  private readonly tiles = new Map<string, RawTexture>();
  private land: LandTexture | null = null;

  constructor(scene: Scene, light: PixelLight) {
    this.scene = scene;
    this.light = light;
    this.pressed = this.keep("pressed", { vertexSource: PRESSED_VERTEX, fragmentSource: PRESSED_FRAGMENT }, { uniforms: ["landNet", "view"], samplers: ["land", "art"] });
    this.lieOn(LEVEL_LAND);
  }

  /** Has shadows fall on ground that lies like this from now on. */
  lieOn(land: PixelLand): void {
    this.land?.land.dispose();
    this.land = landTexture(land, this.scene);
    this.pressed.setTexture("land", this.land.land);
    this.pressed.setVector3("landNet", this.land.net);
  }

  /** A fighter's own picture: a few flat colours, each a patch of it. */
  figure(name: string, picture: BaseTexture): ShaderMaterial {
    return this.pictured(`figure ${name}`, KIND.figure, FIGURE_TONES, picture);
  }

  /** Scenery that brings a picture of its own, as a model made from one does, rather than surfaces known by name. */
  painted(name: string, picture: BaseTexture): ShaderMaterial {
    return this.pictured(`painted ${name}`, KIND.scenery, SCENERY_TONES, picture);
  }

  /** Scenery whose picture was made for smooth 3D, full of fine shades: each point takes the average there, brought to a few steps of light and hue, and what shines in it, by the picture `glow`, shines. Where a picture is see-through, there is nothing. */
  stepped(name: string, picture: BaseTexture, glow: BaseTexture | null): ShaderMaterial {
    const shines = glow ? "vec3 shine = shown(texture2D(glow, vUv, SOFTER).rgb); if (max(shine.r, shine.g) > SHINING) return vec4(shine, 0.0);" : "";
    const cutOut = picture.hasAlpha ? "if (texture2D(picture, vUv, SOFTER).a < CUT) discard;" : "";
    const material = this.solid({
      name: `stepped ${name}`,
      kind: KIND.scenery,
      tones: SCENERY_TONES,
      bothSides: true,
      declare: `uniform sampler2D picture, glow;
      const float SOFTER = ${SOFTER.toFixed(1)};
      const float SHINING = ${SHINING.toFixed(2)};
      ${STEP_GLSL}`,
      helpers: `
      vec3 shown(vec3 texel) { return ${readsLinear(picture) ? "toSrgb(texel)" : "texel"}; }
      vec4 stepped() {
        ${cutOut}
        ${shines}
        vec3 lab = toLab(shown(texture2D(picture, vUv, SOFTER).rgb));
        return vec4(fromLab(inSteps(lab)), 1.0);
      }`,
      colour: "stepped()",
    });
    material.setTexture("picture", picture);
    if (glow) material.setTexture("glow", glow);
    return material;
  }

  /** Written and printed parchments, painted in pixels finer than the picture's: an art pixel is the mean of what is drawn there, not of that and the paper round it, so that lines and prints can be made out from afar. */
  parchment(name: string, picture: BaseTexture): ShaderMaterial {
    const material = this.solid({
      name: `parchment ${name}`,
      kind: KIND.scenery,
      tones: SCENERY_TONES,
      bothSides: true,
      declare: `uniform sampler2D picture;
      ${STEP_GLSL}
      ${TEXELS_GLSL}`,
      helpers: `
      bool isPaper(vec3 lab) { return lab.x >= ${PARCHMENT.light.toFixed(3)} && distance(lab.yz, vec2(${PARCHMENT.hue.map((hue) => hue.toFixed(3)).join(", ")})) < ${PARCHMENT.near.toFixed(3)}; }
      vec4 read() {
        ivec2 size = textureSize(picture, 0);
        lookAt(vUv * vec2(size));
        Cover c = coverOf(1.0);
        vec4 paper = vec4(0.0), drawn = vec4(0.0);
        for (int y = max(c.first.y, 0); y <= min(c.last.y, size.y - 1); y++) {
          for (int x = max(c.first.x, 0); x <= min(c.last.x, size.x - 1); x++) {
            vec4 texel = texelFetch(picture, ivec2(x, y), 0);
            if (texel.a < CUT) continue;
            vec3 lab = toLab(${readsLinear(picture) ? "toSrgb(texel.rgb)" : "texel.rgb"});
            vec4 seen = vec4(lab, 1.0) * shareOf(c, x, y);
            if (isPaper(lab)) paper += seen;
            else drawn += seen;
          }
        }
        float there = paper.a + drawn.a;
        if (there < CUT * wholeShare(c)) discard;
        vec3 ground = paper.a > 0.0 ? paper.rgb / paper.a : drawn.rgb / drawn.a;
        vec3 mark = drawn.a > 0.0 ? drawn.rgb / drawn.a : ground;
        vec3 lab = mix(ground, mark, smoothstep(${DRAWN.faint.toFixed(2)}, ${DRAWN.plain.toFixed(2)}, drawn.a / there));
        return vec4(fromLab(inSteps(lab)), 1.0);
      }`,
      colour: "read()",
    });
    material.setTexture("picture", picture);
    return material;
  }

  /** One flat colour, for something a fighter holds. */
  held(colour: Color3): ShaderMaterial {
    const material = this.solid({ name: `held ${colour.toHexString()}`, kind: KIND.figure, tones: FIGURE_TONES, declare: "uniform vec3 ownColour;", colour: "vec4(ownColour, 1.0)" });
    material.setColor3("ownColour", colour);
    return material;
  }

  /** Scenery, by the name of its own material: painted with that surface's tile, or shining by itself. */
  surface(name: string, glow: string | null = null): ShaderMaterial {
    if (name in GLOWING) return this.glowing(glow ?? (GLOWING[name] as string));
    const known = SURFACE_ALIASES[name] ?? name;
    const surface = known in SURFACE_TILES ? known : PLAIN_SURFACE;
    const material = this.solid({
      name: `surface ${surface}`,
      kind: KIND.scenery,
      tones: SCENERY_TONES,
      declare: `uniform sampler2D tile;
      ${TEXELS_GLSL}`,
      helpers: `
      vec4 tiled() {
        lookAt(vUv * ${TEXELS_PER_METRE.toFixed(1)});
        return tileSeen(tile, 0, 0);
      }`,
      colour: "tiled()",
    });
    material.setTexture("tile", this.tile(surface));
    return material;
  }

  /** Water, blood or pitch, for the meshes a `LiquidView` makes. */
  liquid(kind: LiquidKind): ShaderMaterial {
    return this.keep(`liquid ${kind}`, pixelLiquid(kind, TEXELS_PER_METRE), { attributes: LIQUID_ATTRIBUTES });
  }

  /** Ground of one colour (`#rrggbb`), on which only shadows show. */
  plainGround(colour: string): ShaderMaterial {
    return this.unlit(`plain ground ${colour}`, KIND.ground, colour);
  }

  /** A material with shaders of its own that takes part in the shared light: the ground's, a fire's. One that `adds` lays its colour as light over what is drawn already, by its alpha, and leaves what that belongs to as it was. */
  keep(name: string, source: { readonly vertexSource: string; readonly fragmentSource: string }, extra: { readonly attributes?: readonly string[]; readonly uniforms?: readonly string[]; readonly samplers?: readonly string[]; readonly adds?: boolean } = {}): ShaderMaterial {
    const found = this.made.get(name);
    if (found) return found;
    const material = new ShaderMaterial(name, this.scene, source, {
      attributes: [...ATTRIBUTES, ...(extra.attributes ?? [])],
      uniforms: [...UNIFORMS, ...(extra.uniforms ?? [])],
      samplers: [...(extra.samplers ?? [])],
      needAlphaBlending: extra.adds === true,
    });
    if (extra.adds) material.alphaMode = Constants.ALPHA_ADD;
    material.backFaceCulling = false;
    this.made.set(name, material);
    this.light.fall(material);
    return material;
  }

  /** The ground's tiles side by side, in the order of COVERS. */
  covers(): RawTexture {
    return this.texture("covers", COVERS.length, () => {
      const sheet = new Uint8Array(TILE_SIZE * TILE_SIZE * 4 * COVERS.length);
      COVERS.forEach((cover, place) => {
        const { bytes } = COVER_TILES[cover]();
        for (let row = 0; row < TILE_SIZE; row += 1) sheet.set(bytes.subarray(row * TILE_SIZE * 4, (row + 1) * TILE_SIZE * 4), (row * COVERS.length + place) * TILE_SIZE * 4);
      });
      return sheet;
    });
  }

  /** A tile as a texture, painted the first time it is asked for. */
  texture(name: string, across: number, paint: () => Uint8Array): RawTexture {
    let texture = this.tiles.get(name);
    if (!texture) {
      texture = RawTexture.CreateRGBATexture(paint(), TILE_SIZE * across, TILE_SIZE, this.scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE);
      this.tiles.set(name, texture);
    }
    return texture;
  }

  /** Lets the light as it is now fall on everything, in points as large as they are now. */
  update(): void {
    for (const material of this.made.values()) {
      this.light.fall(material);
      material.setFloat("across", this.pointsAcross);
    }
  }

  dispose(): void {
    for (const material of this.made.values()) material.dispose();
    for (const tile of this.tiles.values()) tile.dispose();
    this.land?.land.dispose();
  }

  private tile(surface: string): RawTexture {
    return this.texture(`tile ${surface}`, 1, () => (SURFACE_TILES[surface] as (typeof SURFACE_TILES)[string])().bytes);
  }

  private glowing(colour: string): ShaderMaterial {
    return this.unlit(`glow ${colour}`, KIND.glow, colour);
  }

  /** One colour whatever light there is. */
  private unlit(name: string, kind: PixelKind, colour: string): ShaderMaterial {
    const material = this.keep(name, { vertexSource: SOLID_VERTEX, fragmentSource: `uniform vec3 ownColour; void main() { gl_FragColor = vec4(ownColour, ${alphaOf(kind)}); }` }, { uniforms: ["ownColour"] });
    material.setColor3("ownColour", Color3.FromHexString(colour));
    return material;
  }

  private pictured(name: string, kind: PixelKind, tones: Tones, picture: BaseTexture): ShaderMaterial {
    picture.updateSamplingMode(Texture.NEAREST_SAMPLINGMODE);
    const texel = "texture2D(picture, vUv)";
    const material = this.solid({ name, kind, tones, declare: "uniform sampler2D picture;", colour: readsLinear(picture) ? `vec4(toSrgb(${texel}.rgb), ${texel}.a)` : texel });
    material.setTexture("picture", picture);
    return material;
  }

  private solid({ name, kind, tones, declare, helpers = "", bothSides = false, colour }: Paint): ShaderMaterial {
    const fragmentSource = `
      varying vec3 vAt; varying vec3 vNormal; varying vec2 vUv; varying float vLit;
      ${declare}
      ${OKLAB_GLSL}
      ${LIGHT_GLSL}
      ${tonesGlsl(tones)}
      ${helpers}
      vec3 outward() {
        vec3 normal = normalize(vNormal);
        ${bothSides ? "if (dot(normal, cross(dFdy(vAt), dFdx(vAt))) < 0.0) normal = -normal;" : ""}
        return normal;
      }
      void main() {
        vec4 own = ${colour};
        // OKLab goes by the cube root of light.
        vec3 lab = toLab(own.rgb) * pow(vLit, 1.0 / 3.0);
        if (own.a < ${SHINES_BELOW}) {
          gl_FragColor = vec4(fromLab(shining(lab, vAt)), ${alphaOf(KIND.glow)});
          return;
        }
        if (lab.x >= ${DARKEST_LIT}) {
          lab += toneOf(dot(outward(), sun));
          lab.x = max(lab.x, 0.12);
        }
        gl_FragColor = vec4(fromLab(underNight(lab, lampSteps(vAt, 0.0))), ${alphaOf(kind)});
      }`;
    return this.keep(name, { vertexSource: SOLID_VERTEX, fragmentSource }, { uniforms: ["ownColour"], samplers: ["picture", "tile", "glow"] });
  }
}

/** Whether the graphics card reads a picture as sRGB: its colours then arrive linear, and must be turned back. */
function readsLinear(picture: BaseTexture): boolean {
  return picture.getInternalTexture()?._useSRGBBuffer === true;
}
