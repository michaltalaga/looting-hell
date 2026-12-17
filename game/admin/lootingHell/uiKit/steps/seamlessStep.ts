import { withEveryPicture } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { drawn, mix, pixelAt } from "../picture.ts";
import type { Picture } from "../picture.ts";

/** How much of a repeating edge is blended into its other end, so one copy runs into the next unseen. */
const BLEND_SHARE = 0.25;
/** An edge shorter than this many pixels is left as it is. */
const MIN_EDGE = 4;

/**
 * For a piece cut into nine parts: makes the edges and the middle repeat without a visible seam, by
 * blending the start of each run into what comes after its end. The corners stay as drawn. Other
 * pieces pass through.
 */
export const SEAMLESS_STEP: PieceStep = {
  id: "seamless",
  run(work) {
    const { component } = work;
    if (component.scaling !== "nine-slice") return Promise.resolve(work);
    return Promise.resolve(withEveryPicture(work, (picture) => repeatingDown(repeatingAcross(picture, component.border), component.border)));
  },
};

/** The picture with the run between its left and right borders made to repeat across, shorter by the part blended away. */
export function repeatingAcross(picture: Picture, border: number): Picture {
  const run = picture.width - 2 * border;
  const blend = Math.round(run * BLEND_SHARE);
  if (run < MIN_EDGE || blend < 1) return picture;
  const end = border + run - blend;
  return drawn(picture.width - blend, picture.height, (x, y) => {
    if (x < border) return pixelAt(picture, x, y);
    if (x >= end) return pixelAt(picture, x + blend, y);
    const along = x - border;
    if (along >= blend) return pixelAt(picture, x, y);
    return mix(pixelAt(picture, end + along, y), pixelAt(picture, x, y), along / blend);
  });
}

/** The same, down the picture. */
export function repeatingDown(picture: Picture, border: number): Picture {
  return turned(repeatingAcross(turned(picture), border));
}

/** The picture with its rows and columns swapped. */
function turned(picture: Picture): Picture {
  return drawn(picture.height, picture.width, (x, y) => pixelAt(picture, y, x));
}
