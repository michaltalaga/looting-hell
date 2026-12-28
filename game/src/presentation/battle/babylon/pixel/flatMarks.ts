import { Color3 } from "@babylonjs/core";
import { EDGE_LINE } from "../../marks/markShapes";
import type { MarkPaint } from "../groundMarksView";
import type { PixelMaterials } from "./pixelMaterials";
import { SOLID_VERTEX } from "./pixelShaders";

/** Adds its colour to the ground, more along the mark's edge than inside it, and leaves alone what the ground says it is. */
const MARK_FRAGMENT = `
varying vec2 vUv;
uniform vec3 ownColour;
uniform float inside, edge;
void main() {
  if (vUv.x < 0.0) discard;
  float bright = vUv.x < ${EDGE_LINE.toFixed(3)} ? edge : inside;
  if (bright == 0.0) discard;
  gl_FragColor = vec4(ownColour, bright);
}`;

/** Marks as flat light on the ground. */
export function flatMarks(materials: PixelMaterials): MarkPaint {
  return (name, { colour, inside, edge }) => {
    const material = materials.keep(`mark ${name}`, { vertexSource: SOLID_VERTEX, fragmentSource: MARK_FRAGMENT }, { uniforms: ["ownColour", "inside", "edge"], adds: true });
    material.setColor3("ownColour", Color3.FromHexString(colour));
    material.setFloat("inside", inside);
    material.setFloat("edge", edge);
    return material;
  };
}
