import type { Spot } from "../../src/presentation/dom/coverings.ts";
import type { Picture } from "../../src/presentation/picture.ts";

/** A line of ink closes the drawing off, so many points high, right under the shadow that lies below its edge. */
const LINE = { high: 3, below: 2, ink: [38, 24, 15] } as const;
/** Beside its ends the parchment is only stained by what is drawn next to it: that goes over into the bare one softly, over so many points at the most. */
const STAIN = 70;

/** A map drawn no further down than an edge that goes across it, `rim`, and beyond its ends no further than those: below lies its bare parchment, as `bareSheet` makes it. */
export function knownSheet(map: Picture, bare: Picture, rim: readonly Spot[]): Picture {
  const { width, height } = map;
  const pixels = map.pixels.slice();
  const across = rim.map(({ x }) => x);
  const [left, right] = [Math.min(...across), Math.max(...across)];
  for (let x = 0; x < width; x += 1) {
    const line = downAt(rim, x) + LINE.below;
    const beside = Math.max(0, left - x, x - right);
    for (let y = Math.max(0, Math.floor(line)); y < height; y += 1) {
      const at = (y * width + x) * 4;
      const isBare = (bare.pixels[at + 3] as number) / 255;
      const [begun, over] = beside > 0 ? [0, covers((y + 1 - line) / Math.min(STAIN, beside))] : [covers(y + 1 - line), covers(y + 1 - line - LINE.high)];
      for (const [colour, ink] of LINE.ink.entries()) {
        const drawn = (map.pixels[at + colour] as number) * (1 - begun) + ink * begun;
        pixels[at + colour] = (map.pixels[at + colour] as number) * (1 - isBare) + (drawn * (1 - over) + (bare.pixels[at + colour] as number) * over) * isBare;
      }
    }
  }
  return { width, height, pixels };
}

/** A share kept from 0 to 1: how much of a point is covered by what begins so far above its foot. */
const covers = (far: number): number => Math.min(1, Math.max(0, far));

/** How far down a line is that goes from spot to spot. */
function downAt(line: readonly Spot[], x: number): number {
  const next = line.findIndex((spot) => spot.x >= x);
  const [to, from] = [line[next] ?? line.at(-1), line[next - 1] ?? line[next] ?? line.at(-1)];
  if (!to || !from) return 0;
  return to.x === from.x ? to.y : from.y + ((x - from.x) / (to.x - from.x)) * (to.y - from.y);
}
