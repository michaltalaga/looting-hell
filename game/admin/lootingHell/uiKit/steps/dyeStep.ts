import { shareOf } from "../../../../src/domain/shares.ts";
import { normalOf, withNormal } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { averageColour, colourOf, lightness, mapped, middleHalf, mix } from "../picture.ts";
import type { Picture, Rgba } from "../picture.ts";

/** What is darker than this share of the material's own lightness takes no dye (a rivet, a burnt edge), and what is lighter than the other takes all of it. */
const TAKES_NONE = 0.26;
const TAKES_ALL = 0.54;
/** What takes no dye is dimmed a little, so that a rivet's shine doesn't outdo the dyed sheet round it. */
const UNDYED_DIMMED = 0.8;
/** How much the material's own light and dark show through the dye: 1 is as they are, more is stronger. */
const GRAIN = 1.15;

const BLACK: Rgba = [0, 0, 0, 255];

/**
 * Soaks the piece in its component's dye: its creases, tears and what fixes it stay, and what it is made of takes
 * the colour. So pieces that differ only in what their colour says are one thing in several colours, whatever a
 * warband's is made of.
 */
export const DYE_STEP: PieceStep = {
  id: "dye",
  async run(work) {
    const { dye } = work.component;
    return dye === null ? work : withNormal(work, dyed(normalOf(work), colourOf(dye)));
  },
};

export function dyed(picture: Picture, dye: Rgba): Picture {
  const material = averageColour(picture, middleHalf(picture));
  const usual = material ? lightness(material) : 0;
  if (usual === 0) return picture;
  return mapped(picture, (colour) => {
    const light = lightness(colour) / usual;
    const taken = shareOf(light, TAKES_NONE, TAKES_ALL);
    const soaked = dye.map((channel) => Math.min(255, channel * light ** GRAIN)) as unknown as Rgba;
    const [r, g, b] = mix(mix(BLACK, colour, UNDYED_DIMMED), soaked, taken);
    return [r, g, b, colour[3]];
  });
}
