import type { Color3 } from "@babylonjs/core";

/** A colour written into a shader. */
export const glslColour = (colour: Color3): string => `vec3(${colour.asArray().map((share) => share.toFixed(4)).join(", ")})`;
