import { Matrix, Mesh, NullEngine, PBRMaterial, Scene, StandardMaterial, Texture, VertexBuffer, VertexData } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BoardView } from "../../../../src/presentation/battle/babylon/boardView";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { planarMapped } from "../../../../src/presentation/battle/babylon/planarMapping";
import { ShapeBuilder } from "../../../../src/presentation/battle/babylon/shapeBuilder";
import { surfacePicture } from "../../../../src/presentation/battle/babylon/surfacePictures";
import { SURFACE_TEXTURES } from "../../../../src/presentation/battle/babylon/surfaceTextures";
import { TexturedSurfaces } from "../../../../src/presentation/battle/babylon/texturedSurfaces";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { boardOf } from "../../support/battleFixtures";

let engine: NullEngine;
let scene: Scene;

beforeEach(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});

afterEach(() => engine.dispose());

/** The texture coordinates of each triangle facing this way, as [u, v] pairs. */
function triangles(data: VertexData, facing: (normal: readonly number[]) => boolean): [number, number][][] {
  const found: [number, number][][] = [];
  const normals = data.normals ?? [];
  const uvs = data.uvs ?? [];
  for (let corner = 0; corner < (data.positions?.length ?? 0) / 3; corner += 3) {
    if (facing(Array.from(normals.slice(corner * 3, corner * 3 + 3)))) found.push([0, 1, 2].map((k) => [uvs[(corner + k) * 2] as number, uvs[(corner + k) * 2 + 1] as number]));
  }
  return found;
}

const spread = (values: readonly number[]) => Math.max(...values) - Math.min(...values);
/** How far a face's texture runs across (u) and up (v), over all its triangles. */
const extent = (faces: [number, number][][]) => ({ across: spread(faces.flat().map(([u]) => u)), up: spread(faces.flat().map(([, v]) => v)) });

describe("planar mapping", () => {
  const box = () => VertexData.CreateBox({ width: 2, height: 1, depth: 3 });

  it("measures each face in metres, level across and up its height, its triangles sharing no corners", () => {
    const mapped = planarMapped(box());
    expect(mapped.indices).toHaveLength(36);
    expect(mapped.positions).toHaveLength(36 * 3);
    expect(extent(triangles(mapped, ([, , z]) => (z as number) > 0.5))).toEqual({ across: 2, up: 1 });
    expect(extent(triangles(mapped, ([x]) => (x as number) < -0.5))).toEqual({ across: 3, up: 1 });
    // Up a wall is up the world: the top edge has the higher v.
    const front = triangles(mapped, ([, , z]) => (z as number) > 0.5).flat();
    const top = Math.max(...front.map(([, v]) => v));
    expect(Math.min(...front.map(([, v]) => v))).toBeCloseTo(top - 1);
    expect(extent(triangles(mapped, ([, y]) => (y as number) > 0.5))).toEqual({ across: 2, up: 3 });
  });

  it("runs up a roof's slope, along its whole length, and scales by the shape's own size", () => {
    const roof = new ShapeBuilder().roof("roof", 0, 4, 2, 1).build().get("roof") as VertexData;
    const slope = extent(triangles(roof, ([, y, z]) => (y as number) > 0.1 && Math.abs(z as number) > 0.1));
    expect(slope.across).toBeCloseTo(4);
    expect(slope.up).toBeCloseTo(Math.hypot(1, 1));
    const doubled = planarMapped(box(), Matrix.Scaling(2, 2, 2));
    expect(extent(triangles(doubled, ([, , z]) => (z as number) > 0.5))).toEqual({ across: 4, up: 2 });
  });

  it("works out normals for a shape that has none, whether its corners are listed or not", () => {
    const data = new VertexData();
    data.positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    expect(planarMapped(data).normals).toHaveLength(9);
    data.indices = [];
    expect(planarMapped(data).normals).toHaveLength(9);
  });
});

describe("textured surfaces", () => {
  const look = () => new TexturedSurfaces(scene, new FlatSurfaces(scene));

  it("draw plaster, stone, timber and roofs with their textures, scaled to metres, and leave the rest to the plain look", () => {
    const surfaces = look();
    const plaster = surfaces.material("plaster", null) as PBRMaterial;
    expect(plaster).toBeInstanceOf(PBRMaterial);
    expect((plaster.albedoTexture as Texture).url).toBe(surfacePicture("plaster", "albedo"));
    expect((plaster.bumpTexture as Texture).url).toBe(surfacePicture("plaster", "normal"));
    expect((plaster.albedoTexture as Texture).uScale).toBe(1 / SURFACE_TEXTURES.plaster.metres);
    expect(surfaces.material("plaster", null)).toBe(plaster);
    for (const surface of ["stone", "timber", "roof"] as const) expect(surfaces.material(surface, null)).toBeInstanceOf(PBRMaterial);
    expect(surfaces.material("bark", null)).toBeInstanceOf(StandardMaterial);
  });

  it("dress a building's plaster and woodwork, on geometry of their own, straw on anything, and leave rocks and unknown materials as they are", () => {
    const surfaces = look();
    const model = (material: string) => {
      const mesh = new Mesh(material, scene);
      VertexData.CreateBox({ size: 2 }).applyToMesh(mesh);
      mesh.material = new StandardMaterial(material, scene);
      return mesh;
    };
    const loaded = model("plaster");
    const copy = loaded.clone("copy");
    surfaces.dress(copy, "building");
    expect(copy.material).toBe(surfaces.material("plaster", null));
    expect(copy.getVerticesData(VertexBuffer.UVKind)).toHaveLength(36 * 2);
    // The loaded model is untouched, ready for the next board.
    expect(loaded.getTotalVertices()).toBe(24);
    expect(loaded.material?.name).toBe("plaster");

    const darkWood = model("dark_wood");
    surfaces.dress(darkWood, "furniture");
    const wood = model("wood");
    surfaces.dress(wood, "furniture");
    expect((darkWood.material as PBRMaterial).albedoTexture).toBe((wood.material as PBRMaterial).albedoTexture);
    expect((darkWood.material as PBRMaterial).albedoColor.r).toBeLessThan((wood.material as PBRMaterial).albedoColor.r);

    const rock = model("stone");
    surfaces.dress(rock, "rock");
    const window = model("window");
    surfaces.dress(window, "building");
    const haystack = model("thatch");
    surfaces.dress(haystack, "other");
    expect(haystack.material).toBeInstanceOf(PBRMaterial);
    expect(rock.material?.name).toBe("stone");
    expect(window.material?.name).toBe("window");
  });

  it("pave roads with cobbles and the rest of the ground with earth, on the board's own texture coordinates, and leave other ground plain", async () => {
    const surfaces = look();
    const road = surfaces.ground("road") as PBRMaterial;
    expect((road.albedoTexture as Texture).url).toBe(surfacePicture("cobble", "albedo"));
    expect(surfaces.ground("road")).toBe(road);
    expect(surfaces.ground("mud")).toBeNull();
    // The board's own ground is trodden earth, coloured by the board in its vertices.
    expect(((surfaces.ground("ground") as PBRMaterial).albedoTexture as Texture).url).toBe(surfacePicture("earth", "albedo"));
    const board = boardOf({ surfaces: [{ kind: "road", area: { x0: 7, z0: 0, x1: 13, z1: 20 } }] });
    const slab = slabGround((shown) => new HexSpace(shown))(scene, surfaces);
    await new BoardView(scene, slab, surfaces, new ModelLibrary(scene, () => Promise.reject(new Error("no models"))), () => null).show({ board, props: [] });
    const patch = scene.getMeshByName("cells road") as Mesh;
    expect(patch.material).toBe(road);
    expect(patch.isVerticesDataPresent(VertexBuffer.ColorKind)).toBe(true);
    expect((scene.getMeshByName("cliff") as Mesh).material).toBe(surfaces.ground("ground"));
  });

  it("plain surfaces leave models' own materials and every patch of ground plain", () => {
    const mesh = new Mesh("wall", scene);
    const own = new StandardMaterial("stone", scene);
    mesh.material = own;
    const plain = new FlatSurfaces(scene);
    plain.dress();
    expect(mesh.material).toBe(own);
    expect(plain.ground()).toBeNull();
  });
});
