import { NORMAL, normalOf } from "../kitStep.ts";
import type { PieceStep } from "../kitStep.ts";
import { lightness, mapped, mix } from "../picture.ts";
import type { Picture, Rgba } from "../picture.ts";
import type { PieceState } from "../uiComponents.ts";

const BLACK: Rgba = [0, 0, 0, 255];
/** How many times brighter a piece under the pointer is: multiplied, as mixing white in would turn dark leather and wax milky. */
const HOVER_BRIGHTER = 1.25;
/** How far toward black a pressed piece goes. */
const PRESSED_DARKER = 0.22;
/** How far a piece that can't be used fades, and how light the grey is that it fades to, against its own lightness: little enough that its colour still says what it would do. */
const DISABLED_FADED = 0.45;
const FADED_LIGHTNESS = 0.6;

/** How each other look is made from the piece's own, pixel by pixel; its alpha stays. */
const LOOKS: Readonly<Record<PieceState, (colour: Rgba) => Rgba>> = {
  hover: ([r, g, b, alpha]) => [Math.min(255, r * HOVER_BRIGHTER), Math.min(255, g * HOVER_BRIGHTER), Math.min(255, b * HOVER_BRIGHTER), alpha],
  pressed: (colour) => mix(colour, BLACK, PRESSED_DARKER),
  disabled: (colour) => {
    const grey = lightness(colour) * FADED_LIGHTNESS;
    return mix(colour, [grey, grey, grey, 255], DISABLED_FADED);
  },
};

/** Makes the piece's other looks (under the pointer, pressed, can't be used) from its own. */
export const STATES_STEP: PieceStep = {
  id: "states",
  async run(work) {
    const normal = normalOf(work);
    const looks = work.component.states.map((state): [string, Picture] => [state, mapped(normal, (colour) => keepAlpha(LOOKS[state](colour), colour))]);
    return { ...work, pictures: new Map([[NORMAL, normal], ...looks]) };
  },
};

function keepAlpha(colour: Rgba, original: Rgba): Rgba {
  return [colour[0], colour[1], colour[2], original[3]];
}
