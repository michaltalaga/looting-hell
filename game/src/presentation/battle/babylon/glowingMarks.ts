import { Color3, Constants, RawTexture, StandardMaterial, Texture } from "@babylonjs/core";
import type { Scene } from "@babylonjs/core";
import type { MarkStyle } from "../marks/groundMarks";
import { EDGE_LINE } from "../marks/markShapes";
import type { MarkPaint } from "./groundMarksView";

/** How far outside and inside a mark's edge the strip of its strengths goes, in metres, and how many texels that takes: the edge comes out soft over about two. */
const STRIP = { outside: 0.05, inside: 0.15, texels: 64 };
const OPAQUE = 255;

/** Marks that shine by themselves, laid over the ground: each corner looks up how strong its mark is there on a strip from outside its edge to its inside. */
export function glowingMarks(scene: Scene): MarkPaint {
  return (name, { colour, inside, edge }) => {
    const material = new StandardMaterial(name, scene);
    material.disableLighting = true;
    material.diffuseColor = Color3.Black();
    material.emissiveColor = Color3.FromHexString(colour);
    material.opacityTexture = strip(scene, { inside, edge });
    material.backFaceCulling = false;
    material.disableDepthWrite = true;
    material.fogEnabled = false;
    return material;
  };
}

function strip(scene: Scene, { inside, edge }: Pick<MarkStyle, "inside" | "edge">): Texture {
  const length = STRIP.outside + STRIP.inside;
  const texels = new Uint8Array(STRIP.texels * 4);
  for (let texel = 0; texel < STRIP.texels; texel += 1) {
    const metres = ((texel + 0.5) / STRIP.texels) * length - STRIP.outside;
    const strength = metres < 0 ? 0 : metres < EDGE_LINE ? edge : inside;
    texels.set([OPAQUE, OPAQUE, OPAQUE, Math.round(strength * OPAQUE)], texel * 4);
  }
  const texture = RawTexture.CreateRGBATexture(texels, STRIP.texels, 1, scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE);
  texture.wrapU = Texture.CLAMP_ADDRESSMODE;
  texture.wrapV = Texture.CLAMP_ADDRESSMODE;
  texture.uScale = 1 / length;
  texture.uOffset = STRIP.outside / length;
  return texture;
}
