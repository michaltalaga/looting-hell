import { NO_STEER } from "../../../../admin/editor/grids.ts";
import type { Steer } from "../../../../admin/editor/grids.ts";
import type { PieceStyle, PieceWork } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import { NORMAL } from "../../../../admin/lootingHell/uiKit/kitStep.ts";
import type { Picture } from "../../../../admin/lootingHell/uiKit/picture.ts";
import type { UiComponent } from "../../../../admin/lootingHell/uiKit/uiComponents.ts";

export const SHEET: UiComponent = { id: "window", description: "an upright rectangle", madeOf: "sheet", scaling: "nine-slice", shape: "rectangle", width: 64, height: 48, cornerWidth: 12, cornerHeight: 10, reach: 3, dye: null, states: [] };
export const BUTTON: UiComponent = { id: "button", description: "a long low rectangle.", madeOf: "button", scaling: "nine-slice", shape: "rectangle", width: 48, height: 12, cornerWidth: 8, cornerHeight: 2, reach: 2, dye: null, states: ["hover", "pressed", "disabled"] };
export const SEAL: UiComponent = { id: "token", description: "a circle", madeOf: "seal", scaling: "whole", shape: "circle", width: 32, height: 32, cornerWidth: 0, cornerHeight: 0, reach: 1, dye: null, states: [] };
export const ARROW: UiComponent = { id: "cursor", description: "an arrowhead", madeOf: "pointer", scaling: "fixed", shape: "arrow", width: 48, height: 48, cornerWidth: 0, cornerHeight: 0, reach: 0, dye: null, states: ["hover"] };
export const HAND: UiComponent = { ...ARROW, id: "cursor-hand", description: "an open hand", shape: "hand" };
export const SWORD: UiComponent = { ...ARROW, id: "cursor-strike", description: "a sword", shape: "sword", dye: "#f00000" };
export const CROSSHAIR: UiComponent = { ...ARROW, id: "cursor-shoot", description: "a crosshair", shape: "crosshair", dye: "#f00000" };
export const STYLE: PieceStyle = { material: "A sheet of torn parchment.", mood: "Grim and silent", seed: 7 };

export function workOf(component: UiComponent, picture?: Picture, style: PieceStyle = STYLE, steer: Steer = NO_STEER): PieceWork {
  return { component, style, steer, pictures: new Map(picture ? [[NORMAL, picture]] : []), colours: null, margin: 0, tip: null };
}
