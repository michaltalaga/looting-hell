import type { Camera, Mesh, Scene } from "@babylonjs/core";
import { Color3, Constants, CubeMapToSphericalPolynomialTools, DirectionalLight, PBRMaterial, RawCubeTexture, Texture, Vector3 } from "@babylonjs/core";
import type { FighterDress } from "./babylonFigures";
import { MAX_LIGHTS, takeLights } from "./lightCap";

/** Light of the fighters' own, on top of the board's: they are lit to be seen, the board to look like a place. */
export interface FighterLight extends FighterDress {
  /** Turns the light of their own down to this share of how it always is. */
  dim(share: number): void;
  dispose(): void;
}

/** Makes the fighters' light for a stage: the composition root chooses which. */
export type FighterLightFactory = (scene: Scene, camera: Camera) => FighterLight;

/** The light that comes from over the viewer's left shoulder, so that the side of a fighter turned to the player is never in shade: its way as the camera sees it, colour and strength. */
const KEY = { way: new Vector3(0.75, -0.7, 0.6), colour: Color3.FromHexString("#ffe2b8"), strength: 3.6 } as const;
/** How many lights a fighter takes at once: all of the board's, and this one. */
const MOST_LIGHTS = MAX_LIGHTS + 1;

/** What surrounds the fighters, as bare metal and wet leather mirror it: dim walls, a glow from below, and a few lamps. Colours are red, green and blue in linear light, 0 to 1. */
const SURROUNDINGS = {
  /** How bright a full 1 is. */
  strength: 2.6,
  overhead: [0.16, 0.15, 0.14],
  around: [0.07, 0.06, 0.055],
  below: [0.09, 0.035, 0.02],
  /** Each lamp: the way to it, how wide it is (the cosine of half its angle), and its colour. */
  lamps: [
    { way: new Vector3(-0.5, 0.7, -0.5).normalize(), wide: 0.93, colour: [1, 0.9, 0.74] },
    { way: new Vector3(0.7, 0.5, -0.5).normalize(), wide: 0.95, colour: [0.8, 0.78, 0.76] },
    { way: new Vector3(-0.6, 0.45, 0.66).normalize(), wide: 0.95, colour: [0.45, 0.62, 0.8] },
    { way: new Vector3(0.75, 0.25, 0.6).normalize(), wide: 0.86, colour: [1, 0.3, 0.1] },
  ],
} as const;
/** The surroundings' pictures are this many points a side: they are only ever seen blurred. */
const FACE = 32;
const CHANNELS = 4;
const FULL = 255;
const GAMMA = 2.2;

type Light = readonly [number, number, number];

/** A light that follows the camera, and surroundings for metal to mirror, for fighters alone. */
export const litForTheViewer: FighterLightFactory = (scene, camera) => {
  const key = new DirectionalLight("fighters' key", KEY.way.normalizeToNew(), scene);
  key.parent = camera;
  key.diffuse = KEY.colour;
  key.specular = KEY.colour;
  key.intensity = KEY.strength;
  // With no fighter to light yet, it must not light the board.
  key.includedOnlyMeshes = [];
  key.setEnabled(false);
  const around = surroundings(scene);
  const light = (mesh: Mesh): void => {
    key.includedOnlyMeshes.push(mesh);
    key.setEnabled(true);
    // In the order they were made, whether the mesh was there before the board's lamps or after: another order is another shader.
    mesh.lightSources.sort((one, other) => one.uniqueId - other.uniqueId);
    if (!(mesh.material instanceof PBRMaterial)) return;
    mesh.material.reflectionTexture = around;
    takeLights(mesh.material, MOST_LIGHTS);
  };
  return {
    body: light,
    held: light,
    dim(share) {
      key.intensity = KEY.strength * share;
    },
    dispose() {
      key.dispose();
      around.dispose();
    },
  };
};

/** What the fighters mirror, as a texture for whatever stands by them: whoever makes it disposes it. */
export function surroundings(scene: Scene): RawCubeTexture {
  const faces = FACE_WAYS.map((wayOf) => faceOf(wayOf));
  const [right, left, up, down, front, back] = faces.map(({ light }) => light) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  const texture = new RawCubeTexture(scene, faces.map(({ shown }) => shown), FACE, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTURETYPE_UNSIGNED_BYTE, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  texture.gammaSpace = true;
  texture.level = SURROUNDINGS.strength;
  texture.sphericalPolynomial = CubeMapToSphericalPolynomialTools.ConvertCubeMapToSphericalPolynomial({ size: FACE, right, left, up, down, front, back, format: Constants.TEXTUREFORMAT_RGBA, type: Constants.TEXTURETYPE_FLOAT, gammaSpace: false });
  return texture;
}

/** The way out through a spot of each face of a cube, its spot across and down from -1 to 1, in the order a cube map keeps them: right, left, up, down, front, back. */
const FACE_WAYS: readonly ((across: number, down: number) => Vector3)[] = [
  (across, down) => new Vector3(1, -down, -across),
  (across, down) => new Vector3(-1, -down, across),
  (across, down) => new Vector3(across, 1, down),
  (across, down) => new Vector3(across, -1, -down),
  (across, down) => new Vector3(across, -down, 1),
  (across, down) => new Vector3(-across, -down, -1),
];

/** One face of the surroundings: as light, and as a picture shows it. */
function faceOf(wayOf: (across: number, down: number) => Vector3): { readonly light: Float32Array; readonly shown: Uint8Array } {
  const light = new Float32Array(FACE * FACE * CHANNELS).fill(1);
  const shown = new Uint8Array(light.length).fill(FULL);
  const middleOf = (point: number) => ((point + 0.5) / FACE) * 2 - 1;
  for (let row = 0; row < FACE; row += 1) {
    for (let column = 0; column < FACE; column += 1) {
      lightFrom(wayOf(middleOf(column), middleOf(row)).normalize()).forEach((value, channel) => {
        const at = (row * FACE + column) * CHANNELS + channel;
        light[at] = value;
        shown[at] = Math.round(value ** (1 / GAMMA) * FULL);
      });
    }
  }
  return { light, shown };
}

function lightFrom(way: Vector3): Light {
  const lamp = SURROUNDINGS.lamps.find((each) => Vector3.Dot(each.way, way) > each.wide);
  if (lamp) return lamp.colour;
  const [toward, share] = way.y > 0 ? [SURROUNDINGS.overhead, way.y] : [SURROUNDINGS.below, -way.y];
  return SURROUNDINGS.around.map((value, channel) => value + ((toward[channel] as number) - value) * share) as unknown as Light;
}
