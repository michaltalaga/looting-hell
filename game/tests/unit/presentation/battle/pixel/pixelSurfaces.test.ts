// @vitest-environment jsdom
import { CreateBox, NullEngine, PBRMaterial, RawTexture, Scene, Vector3, VertexBuffer } from "@babylonjs/core";
import type { Mesh, ShaderMaterial } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PixelLight } from "../../../../../src/presentation/battle/babylon/pixel/pixelLight";
import { PixelMaterials } from "../../../../../src/presentation/battle/babylon/pixel/pixelMaterials";
import { keepsPicture, PixelSurfaces } from "../../../../../src/presentation/battle/babylon/pixel/pixelSurfaces";

let engine: NullEngine;
let scene: Scene;
let materials: PixelMaterials;
let surfaces: PixelSurfaces;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
  materials = new PixelMaterials(scene, new PixelLight(Vector3.Up()));
  surfaces = new PixelSurfaces(materials);
});

afterEach(() => {
  scene.dispose();
  engine.dispose();
});

function boxOf(material: string, picture: RawTexture | null = null): Mesh {
  const box = CreateBox("box", {}, scene);
  const made = new PBRMaterial(material, scene);
  made.albedoTexture = picture;
  box.material = made;
  return box;
}

const pictureOf = () => RawTexture.CreateRGBTexture(new Uint8Array([200, 40, 40]), 1, 1, scene);
const FINE = 512;
const finePictureOf = () => RawTexture.CreateRGBTexture(new Uint8Array(FINE * FINE * 3), FINE, FINE, scene);
const shaderOf = (mesh: Mesh) => (mesh.material as ShaderMaterial).shaderPath;
const uvsOf = (mesh: Mesh) => [...(mesh.getVerticesData(VertexBuffer.UVKind) ?? [])];
const texturesOf = (mesh: Mesh) => (mesh.material as ShaderMaterial).getActiveTextures();

describe("scenery in pixels", () => {
  it("keeps the picture a model brings and how it lies on it, as one made from a picture does", () => {
    const picture = pictureOf();
    const statue = boxOf("painted", picture);
    const lay = uvsOf(statue);
    surfaces.dress(statue, "other");
    expect(texturesOf(statue)).toContain(picture);
    expect(uvsOf(statue)).toEqual(lay);
  });

  it("brings a picture made for smooth 3D to a few colours, and lets what glows in it shine", () => {
    const [small, fine, glow] = [pictureOf(), finePictureOf(), pictureOf()];
    const [toy, cottage] = [boxOf("painted", small), boxOf("scenery", fine)];
    (cottage.material as PBRMaterial).emissiveTexture = glow;
    for (const mesh of [toy, cottage]) surfaces.dress(mesh, "building");
    expect(texturesOf(cottage)).toEqual(expect.arrayContaining([fine, glow]));
    expect(shaderOf(cottage)).not.toBe(shaderOf(toy));
  });

  it("paints a model without one by its materials' names, a tile laid over it in metres, the same tile for the same name", () => {
    const [plank, other, marble] = [boxOf("wood"), boxOf("wood"), boxOf("marble")];
    const lay = uvsOf(plank);
    for (const mesh of [plank, other, marble]) surfaces.dress(mesh, "building");
    expect(uvsOf(plank)).not.toEqual(lay);
    expect(other.material).toBe(plank.material);
    expect(marble.material).not.toBe(plank.material);
  });
});

describe("whatever is drawn in pixels", () => {
  it("keeps the picture it brings, and is left as it is to be painted another way where it brings none", () => {
    const [relic, blade] = [boxOf("gold", finePictureOf()), boxOf("steel")];
    const steel = blade.material;
    expect([relic, blade].map((mesh) => keepsPicture(mesh, materials))).toEqual([true, false]);
    expect(texturesOf(relic)).toHaveLength(1);
    expect(blade.material).toBe(steel);
  });

  it("is lit as fighters are when they hold it, not as scenery", () => {
    const [onTheGround, inHand] = [boxOf("painted", pictureOf()), boxOf("painted", pictureOf())];
    keepsPicture(onTheGround, materials);
    keepsPicture(inHand, materials, "figure");
    expect(shaderOf(inHand)).not.toBe(shaderOf(onTheGround));
  });

  it("has a picture of its own, whatever else goes by the same name", () => {
    const pictures = [pictureOf(), pictureOf()];
    const swords = pictures.map((picture) => boxOf("painted", picture));
    for (const sword of swords) keepsPicture(sword, materials, "figure");
    expect(swords.map(texturesOf)).toEqual(pictures.map((picture) => expect.arrayContaining([picture])));
  });
});
