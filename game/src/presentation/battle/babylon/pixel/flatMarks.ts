import { Color3, Constants } from "@babylonjs/core";
import { EDGE_LINE } from "../../marks/markShapes";
import type { MarkPaint } from "../groundMarksView";
import type { PixelMaterials } from "./pixelMaterials";
import { LINE_ALPHA, SOLID_VERTEX } from "./pixelShaders";

/** Lays its colour over the ground, more along the mark's edge than inside it, and leaves alone what the ground says it is, which is in its alpha, but for the edge being a line. */
const MARK_FRAGMENT = `
varying vec2 vUv;
uniform vec3 ownColour;
uniform float inside, edge;
void main() {
  if (vUv.x < 0.0) discard;
  bool onEdge = vUv.x < ${EDGE_LINE.toFixed(3)};
  float bright = onEdge ? edge : inside;
  if (bright == 0.0) discard;
  gl_FragColor = vec4(ownColour * bright, onEdge ? ${LINE_ALPHA} : 0.0);
}`;

/** Marks as flat light on the ground, which takes from it as much as it gives: only added, every colour would come out white on bright ground. */
export function flatMarks(materials: PixelMaterials): MarkPaint {
  return (name, { colour, inside, edge }) => {
    const material = materials.keep(`mark ${name}`, { vertexSource: SOLID_VERTEX, fragmentSource: MARK_FRAGMENT }, { uniforms: ["ownColour", "inside", "edge"], adds: true });
    material.alphaMode = Constants.ALPHA_SCREENMODE;
    material.setColor3("ownColour", Color3.FromHexString(colour));
    material.setFloat("inside", inside);
    material.setFloat("edge", edge);
    return material;
  };
}
