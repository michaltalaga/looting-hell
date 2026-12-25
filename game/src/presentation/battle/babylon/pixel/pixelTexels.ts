import type { Cover } from "../groundCover";
import { COVERS } from "../groundCover";
import { SHINES_BELOW } from "./pixelShaders";
import { TILE_SIZE } from "./pixelTile";

/** Texels are read for an art pixel at most this far from its middle, each way: about as far as it reaches over ground seen almost along it. */
const FURTHEST_READ = 6;

/**
 * Tiles as whole art pixels show them. A surface seen aslant has several texels to an art pixel: were one of them taken,
 * thin lines such as the joints of a road would come and go with every step of the viewer; were they shared out whole,
 * the lines would jump from one row of art pixels to the next, each at another moment. Here an art pixel is the mean of
 * what it covers, each texel weighing as much as lies in it, so whatever is on the surface flows evenly past the viewer.
 */
export const TEXELS_GLSL = `
uniform float across;
/** What the art pixel that a point is of covers of a surface, in texels: its middle, and the ways along its two sides. */
vec2 middle, rightward, upward;
void lookAt(vec2 texels) {
  vec2 toMiddle = 0.5 * across - mod(gl_FragCoord.xy, across);
  rightward = dFdx(texels);
  upward = dFdy(texels);
  middle = texels + rightward * toMiddle.x + upward * toMiddle.y;
  rightward *= across;
  upward *= across;
}
/** The texel in the art pixel's middle. */
ivec2 middleTexel() { return ivec2(floor(middle)); }
/** Half more or half less, by turns from texel to texel, for dithering; the more of them an art pixel covers, the less, as they even out. */
float checkered() {
  ivec2 texel = middleTexel();
  return (float((texel.x + texel.y) & 1) - 0.5) * clamp(2.0 - max(length(rightward), length(upward)), 0.0, 1.0);
}
vec4 texelAt(sampler2D sheet, int tile, ivec2 texel) { return texelFetch(sheet, (texel & ${TILE_SIZE - 1}) + ivec2(tile * ${TILE_SIZE}, 0), 0); }
/** A tile of a sheet as the art pixel shows it, its texels so many halvings coarser: what shines in it, if half a texel or more of that does, or else the mean of the rest. */
vec4 tileSeen(sampler2D sheet, int tile, int coarser) {
  float size = float(1 << coarser);
  vec2 at = middle / size;
  vec2 wide = rightward / size, high = upward / size;
  vec4 nearest = texelAt(sheet, tile, ivec2(floor(at)));
  float area = wide.x * high.y - wide.y * high.x;
  if (abs(area) < 0.0001) return nearest;
  // Half the sides of a texel, as shares of the art pixel's.
  vec2 texelSide = 0.5 * vec2(abs(high.x) + abs(high.y), abs(wide.x) + abs(wide.y)) / abs(area);
  vec2 reach = min(0.5 * (abs(wide) + abs(high)), ${FURTHEST_READ.toFixed(1)});
  ivec2 first = ivec2(floor(at - reach)), last = ivec2(floor(at + reach));
  vec4 solid = vec4(0.0), shines = vec4(0.0);
  for (int y = first.y; y <= last.y; y++) {
    for (int x = first.x; x <= last.x; x++) {
      vec2 off = vec2(x, y) + 0.5 - at;
      vec2 place = vec2(off.x * high.y - off.y * high.x, wide.x * off.y - wide.y * off.x) / area;
      vec2 shared = max(min(vec2(0.5), place + texelSide) - max(vec2(-0.5), place - texelSide), 0.0);
      float share = shared.x * shared.y;
      vec4 texel = texelAt(sheet, tile, ivec2(x, y));
      if (texel.a < ${SHINES_BELOW}) shines += vec4(texel.rgb, 1.0) * share;
      else solid += vec4(texel.rgb, 1.0) * share;
    }
  }
  vec2 whole = min(texelSide * 2.0, 1.0);
  if (shines.a > 0.5 * whole.x * whole.y) return vec4(shines.rgb / shines.a, 0.0);
  if (solid.a == 0.0) return nearest;
  return vec4(solid.rgb / solid.a, 1.0);
}`;

/** Where a cover lies in the sheet of the ground's tiles. */
export const coverIndex = (cover: Cover): number => COVERS.indexOf(cover);
