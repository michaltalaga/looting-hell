import type { Cover } from "../../ground/groundCover";
import { COVERS } from "../../ground/groundCover";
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
/** What of a surface an art pixel covers, its texels so many times larger: its middle and its sides in them, how much it covers, half the sides of a texel as shares of its own, and the texels it reaches. */
struct Cover { vec2 at; vec2 wide; vec2 high; float area; vec2 texelSide; ivec2 first; ivec2 last; };
Cover coverOf(float size) {
  Cover c;
  c.at = middle / size;
  c.wide = rightward / size;
  c.high = upward / size;
  c.area = c.wide.x * c.high.y - c.wide.y * c.high.x;
  c.texelSide = 0.5 * vec2(abs(c.high.x) + abs(c.high.y), abs(c.wide.x) + abs(c.wide.y)) / abs(c.area);
  vec2 reach = min(0.5 * (abs(c.wide) + abs(c.high)), ${FURTHEST_READ.toFixed(1)});
  c.first = ivec2(floor(c.at - reach));
  c.last = ivec2(floor(c.at + reach));
  return c;
}
/** How much of the art pixel a texel takes up, and how much one lying wholly in it would. */
float shareOf(Cover c, int x, int y) {
  vec2 off = vec2(x, y) + 0.5 - c.at;
  vec2 place = vec2(off.x * c.high.y - off.y * c.high.x, c.wide.x * off.y - c.wide.y * off.x) / c.area;
  vec2 shared = max(min(vec2(0.5), place + c.texelSide) - max(vec2(-0.5), place - c.texelSide), 0.0);
  return shared.x * shared.y;
}
float wholeShare(Cover c) {
  vec2 whole = min(c.texelSide * 2.0, 1.0);
  return whole.x * whole.y;
}
vec4 texelAt(sampler2D sheet, int tile, ivec2 texel) { return texelFetch(sheet, (texel & ${TILE_SIZE - 1}) + ivec2(tile * ${TILE_SIZE}, 0), 0); }
/** A tile of a sheet as the art pixel shows it, its texels so many halvings coarser: what shines in it, if half a texel or more of that does, or else the mean of the rest. */
vec4 tileSeen(sampler2D sheet, int tile, int coarser) {
  Cover c = coverOf(float(1 << coarser));
  vec4 nearest = texelAt(sheet, tile, ivec2(floor(c.at)));
  if (abs(c.area) < 0.0001) return nearest;
  vec4 solid = vec4(0.0), shines = vec4(0.0);
  for (int y = c.first.y; y <= c.last.y; y++) {
    for (int x = c.first.x; x <= c.last.x; x++) {
      float share = shareOf(c, x, y);
      vec4 texel = texelAt(sheet, tile, ivec2(x, y));
      if (texel.a < ${SHINES_BELOW}) shines += vec4(texel.rgb, 1.0) * share;
      else solid += vec4(texel.rgb, 1.0) * share;
    }
  }
  if (shines.a > 0.5 * wholeShare(c)) return vec4(shines.rgb / shines.a, 0.0);
  if (solid.a == 0.0) return nearest;
  return vec4(solid.rgb / solid.a, 1.0);
}`;

/** Where a cover lies in the sheet of the ground's tiles. */
export const coverIndex = (cover: Cover): number => COVERS.indexOf(cover);
