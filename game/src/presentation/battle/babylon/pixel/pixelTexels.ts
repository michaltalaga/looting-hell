import type { Cover } from "../groundCover";
import { COVERS } from "../groundCover";
import { SHINES_BELOW } from "./pixelShaders";
import { TILE_SIZE } from "./pixelTile";

/** At most this many texels along each way are read for one art pixel: about as many as it covers of ground seen almost along it. */
const MOST_READ = 8;
/** How far an art pixel's colour is drawn from the mean of its texels to the darkest of them, so that joints and cracks thinner than it stay lines. */
const DARK_STANDS_OUT = 0.5;

/**
 * Tiles as whole art pixels show them. A surface seen aslant has several texels to an art pixel: were one of them taken,
 * thin lines such as the joints of a road would come and go with every step of the viewer. Here every texel falls to the
 * one art pixel its middle lies in, and an art pixel takes the colour of all its texels together, so a line never goes
 * missing and never shows twice, however the camera moves.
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
/** The texel in the art pixel's middle, of texels so many halvings coarser. */
ivec2 middleTexel(int coarser) { return ivec2(floor(middle)) >> coarser; }
vec4 texelAt(sampler2D sheet, int tile, ivec2 texel) { return texelFetch(sheet, (texel & ${TILE_SIZE - 1}) + ivec2(tile * ${TILE_SIZE}, 0), 0); }
/** A tile of a sheet as the art pixel shows it, its texels so many halvings coarser: what shines in it, if anything does, or else its mean, drawn to its darkest. */
vec4 tileSeen(sampler2D sheet, int tile, int coarser) {
  float size = float(1 << coarser);
  vec2 at = middle / size;
  // At least a texel wide each way, or an art pixel between two middles would have none.
  vec2 wide = rightward / size, high = upward / size;
  wide *= max(1.0, 1.0 / max(length(wide), 0.0001));
  high *= max(1.0, 1.0 / max(length(high), 0.0001));
  vec4 nearest = texelAt(sheet, tile, ivec2(floor(at)));
  float area = wide.x * high.y - wide.y * high.x;
  if (abs(area) < 0.0001) return nearest;
  vec2 reach = 0.5 * (abs(wide) + abs(high));
  ivec2 first = ivec2(ceil(at - reach - 0.5));
  ivec2 last = min(ivec2(floor(at + reach - 0.5)), first + ${MOST_READ - 1});
  vec4 solid = vec4(0.0), shines = vec4(0.0);
  vec3 darkest = vec3(1.0);
  const vec3 LIGHTNESS = vec3(0.3, 0.59, 0.11);
  for (int y = first.y; y <= last.y; y++) {
    for (int x = first.x; x <= last.x; x++) {
      vec2 off = vec2(x, y) + 0.5 - at;
      vec2 place = vec2(off.x * high.y - off.y * high.x, wide.x * off.y - wide.y * off.x) / area + 0.5;
      if (place.x < 0.0 || place.x >= 1.0 || place.y < 0.0 || place.y >= 1.0) continue;
      vec4 texel = texelAt(sheet, tile, ivec2(x, y));
      if (texel.a < ${SHINES_BELOW}) {
        shines += vec4(texel.rgb, 1.0);
        continue;
      }
      solid += vec4(texel.rgb, 1.0);
      if (dot(texel.rgb, LIGHTNESS) < dot(darkest, LIGHTNESS)) darkest = texel.rgb;
    }
  }
  if (shines.a > 0.0) return vec4(shines.rgb / shines.a, 0.0);
  if (solid.a == 0.0) return nearest;
  return vec4(mix(solid.rgb / solid.a, darkest, ${DARK_STANDS_OUT.toFixed(2)}), 1.0);
}`;

/** Where a cover lies in the sheet of the ground's tiles. */
export const coverIndex = (cover: Cover): number => COVERS.indexOf(cover);
