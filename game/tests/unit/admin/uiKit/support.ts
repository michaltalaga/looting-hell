import { NO_STEER } from "../../../../admin/editor/grids.ts";
import type { Steer } from "../../../../admin/editor/grids.ts";
import type { PieceStyle, PieceWork } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { NORMAL } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import type { Picture } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { UiComponent } from "../../../../admin/lootingHell/uiKit/uiComponents.ts";

export const FRAME: UiComponent = { id: "window", description: "a window frame", scaling: "nine-slice", shape: "rectangle", width: 64, height: 48, border: 12, states: [] };
export const BUTTON: UiComponent = { id: "button", description: "a button.", scaling: "nine-slice", shape: "rounded", width: 48, height: 24, border: 8, states: ["hover", "pressed", "disabled"] };
export const TOKEN: UiComponent = { id: "token", description: "a round token", scaling: "whole", shape: "circle", width: 32, height: 32, border: 0, states: [] };
export const PALETTE = ["#f0e0c0", "#201010", "#a04030"];
export const STYLE: PieceStyle = { conceptArt: null, styleWords: ["ink lines", "patched cloth"], palette: PALETTE, seed: 7 };

export function workOf(component: UiComponent, picture?: Picture, style: PieceStyle = STYLE, steer: Steer = NO_STEER): PieceWork {
  return { component, style, steer, pictures: new Map(picture ? [[NORMAL, picture]] : []), ink: null };
}
