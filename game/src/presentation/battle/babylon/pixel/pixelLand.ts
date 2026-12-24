import { Constants, RawTexture, Vector3 } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";

/** How high the ground lies at the crossings of a square net: its first corner, how far apart its lines are, in metres, how many run up the picture, and the heights, row by row. */
export interface PixelLand {
  readonly from: { readonly x: number; readonly z: number };
  readonly apart: number;
  readonly columns: number;
  readonly heights: Float32Array;
}

/** Ground as level as a battle's board. */
export const LEVEL_LAND: PixelLand = { from: { x: 0, z: 0 }, apart: 1, columns: 1, heights: new Float32Array(1) };

/** The land as shaders read it: its heights as a picture, and its first corner's x and z with how many lines there are to a metre. */
export interface LandTexture {
  readonly land: RawTexture;
  readonly net: Vector3;
}

export function landTexture({ from, apart, columns, heights }: PixelLand, scene: Scene): LandTexture {
  const land = RawTexture.CreateRTexture(heights, columns, heights.length / columns, scene, false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT);
  return { land, net: new Vector3(from.x, from.z, 1 / apart) };
}

/** Defines `float landAt(vec2 at)`: how high the ground lies there, in metres. Past its net it goes on as high as at the edge. */
export const LAND_GLSL = `
uniform highp sampler2D land;
uniform vec3 landNet;
float landAt(vec2 at) {
  ivec2 last = textureSize(land, 0) - 1;
  vec2 net = clamp((at - landNet.xy) * landNet.z, vec2(0.0), vec2(last));
  ivec2 near = ivec2(net);
  ivec2 far = min(near + 1, last);
  vec2 share = net - vec2(near);
  return mix(
    mix(texelFetch(land, near, 0).r, texelFetch(land, ivec2(far.x, near.y), 0).r, share.x),
    mix(texelFetch(land, ivec2(near.x, far.y), 0).r, texelFetch(land, far, 0).r, share.x),
    share.y);
}`;
