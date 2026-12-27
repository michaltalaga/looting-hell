// @vitest-environment jsdom
import { CreateBox, InternalTexture, InternalTextureSource, NullEngine, PBRMaterial, Vector3, VertexBuffer } from "@babylonjs/core";
import type { Mesh } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GAME_VERSIONS, PLACE_VERSIONS } from "../../../admin/lootingHell/looks/gameLooks.ts";
import { liquidsOf } from "../../../admin/lootingHell/looks/liquids.ts";
import type { Figure } from "../../../admin/stage/figure.ts";
import { ModelStage } from "../../../admin/stage/modelStage.ts";
import type { Version } from "../../../admin/stage/versions.ts";
import { boardLooks, PIXELS_FLAT, PIXELS_IN_PERSPECTIVE } from "../../../src/composition/boardLooks.ts";
import { GAME_LOOKS } from "../../../src/composition/gameLooks.ts";
import { stillAir } from "../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere.ts";
import { LIE } from "../../../src/presentation/battle/babylon/liquid/liquidSheet.ts";
import { PixelStage } from "../../../src/presentation/battle/babylon/pixel/pixelStage.ts";
import { slabGround } from "../../../src/presentation/battle/babylon/slabGround.ts";
import { HexSpace } from "../../../src/rules/battle/hexSpace.ts";
import { withCubeTextures } from "../support/cubeTextures.ts";
import { tinyFigure, tinyPart } from "./stage/tinyModels.ts";

const WIDTH = 600;
const HEIGHT = 400;
const FILES: Record<string, Uint8Array> = { "/figure.glb": tinyFigure(), "/part.glb": tinyPart(), "/house.glb": tinyPart(6) };
const PIXELS = GAME_VERSIONS.filter(({ flat }) => flat);

let engine: NullEngine;
let stage: ModelStage;

const open = (version: Version) => (stage = new ModelStage(engine, (url) => Promise.resolve(FILES[url]!), version.look));
const materialOf = (name: string) => (stage.scene.getMeshByName(name) as Mesh).material?.getClassName();

beforeEach(() => {
  engine = withCubeTextures(new NullEngine({ renderWidth: WIDTH, renderHeight: HEIGHT, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 }));
  engine.getRenderingCanvas = () => document.createElement("canvas");
  // The null engine has no depth textures of its own.
  engine.createDepthStencilTexture = () => new InternalTexture(engine, InternalTextureSource.DepthStencil);
});

afterEach(() => {
  stage?.dispose();
  engine.dispose();
});

describe("the versions the editor shows things in", () => {
  it("are the looks the game's options offer, each under its name there, with ordinary 3D as full quality", () => {
    const [best, ...others] = GAME_LOOKS;
    expect(GAME_VERSIONS.map(({ shows }) => shows)).toEqual([best, ...others].map(({ figures }) => figures));
    expect(GAME_VERSIONS.slice(1).map(({ label }) => label)).toEqual(others.map(({ name }) => name));
    expect(new Set(GAME_VERSIONS.flatMap(({ id, flat }) => (flat ? [id, flat.id] : [id]))).size).toBe(GAME_VERSIONS.length + PIXELS.length);
  });

  it("are for a place full quality first, then each of the battle's pixel looks under its own id, with perspective until that is turned off", () => {
    const looks = boardLooks({ read: () => Promise.reject(new Error("not read")), modelUrl: () => null }, { setting: { ground: slabGround((board) => new HexSpace(board)), atmosphere: stillAir }, depths: [PIXELS_FLAT, PIXELS_IN_PERSPECTIVE] });
    const inPixels = looks.filter((look) => {
      const drawnBy = look.stage(engine);
      drawnBy.dispose();
      return drawnBy instanceof PixelStage;
    });
    const [best, ...places] = PLACE_VERSIONS;
    expect(best.flat).toBeUndefined();
    const { id: ending } = PIXELS_IN_PERSPECTIVE;
    expect(places.flatMap(({ id, flat }) => [flat!.id, id])).toEqual(inPixels.map(({ id }) => id));
    for (const { id, label, flat } of places) {
      expect(id).toBe(`${flat!.id}${ending}`);
      expect(inPixels.map(({ name }) => name)).toContain(label);
    }
  });
});

describe("figures as an AI drew them", () => {
  it("are shown as bright as they were drawn, as this picture isn't graded", () => {
    open(GAME_VERSIONS.find(({ shows }) => shows === "drawn")!);
    const body = CreateBox("body", {}, stage.scene);
    const paint = new PBRMaterial("paint", stage.scene);
    paint.unlit = true;
    body.material = paint;
    stage["look"].body(body);
    expect((body.material as PBRMaterial).albedoColor.r).toBe(1);
  });
});

describe.each(GAME_VERSIONS.map((version) => [version.id, version] as const))("water shown in %s", (_, version) => {
  it("is drawn in the game's own material for it, and casts no shadow", async () => {
    open(version);
    const cast: (readonly string[])[] = [];
    const look = stage["look"];
    const show = look.show.bind(look);
    look.show = (standing) => {
      cast.push(standing.surfaces.map(({ name }) => name));
      show(standing);
    };
    await stage.show([{ model: "/house.glb", scenery: "rock", surfaces: liquidsOf({ id: "pond", size: { width: 3, depth: 3, height: 0.2 }, liquids: [{ kind: "water", form: "pool", width: 2, depth: 2, height: 0 }] }) }]);
    const water = stage.scene.getMeshByName("water") as Mesh;
    expect(water.material).toBe(look.surface("water"));
    expect(water.getTotalVertices()).toBeGreaterThan(0);
    expect(cast).toEqual([["water"]]);
    await stage.show([{ model: "/house.glb", scenery: "rock" }]);
    expect(stage.scene.getMeshByName("water")).toBeNull();
  });

  it("runs out of a spring to its right, as the model has its mouth there", async () => {
    await open(version).show([{ model: "/house.glb", scenery: "rock", surfaces: liquidsOf({ id: "spring", size: { width: 4, depth: 4, height: 2 }, liquids: [{ kind: "water", form: "spring", width: 4, depth: 1.5, height: 0 }] }) }]);
    const water = stage.scene.getMeshByName("water") as Mesh;
    const [places, lies] = [water.getVerticesData(VertexBuffer.PositionKind)!, water.getVerticesData(LIE)!];
    const inModel = [...places].filter((_, index) => index % 3 === 0).map((x) => x * water.scaling.x);
    const wet = inModel.filter((_, corner) => lies[corner * 4]! > 0);
    expect(Math.max(...wet)).toBeCloseTo(2);
    expect(Math.min(...wet)).toBeGreaterThan(-1);
  });
});

describe.each(PIXELS.flatMap((version) => [version, version.flat!]).map((version) => [version.id, version] as const))("%s", (_, version) => {
  const MOB: readonly Figure[] = [{ model: "/figure.glb", label: "Hag", attached: [{ model: "/part.glb", bone: "socket_hand_r" }] }, { model: "/house.glb", scenery: "building" }];

  it("draws figures, what they hold and scenery in the battle's pixel materials", async () => {
    await open(GAME_VERSIONS[0]).show(MOB);
    const smooth = ["body", "blade"].map(materialOf);
    stage.dispose();
    expect(await open(version).show(MOB)).toEqual([]);
    stage.render();
    for (const material of ["body", "blade"].map(materialOf)) expect(smooth).not.toContain(material);
  });

  it("looks from where the user turned and moved the camera", async () => {
    await open(version).show([{ model: "/figure.glb", label: "Hag" }]);
    const spotOf = (at: Vector3) => {
      stage.render();
      return stage["look"].spotOf(at, WIDTH, HEIGHT);
    };
    const { target } = stage.camera;
    const middle = spotOf(target);
    // The picture is made of whole art pixels, so the middle is off by one at most.
    expect(Math.abs(middle.x - WIDTH / 2)).toBeLessThanOrEqual(4);
    expect(Math.abs(middle.y - HEIGHT / 2)).toBeLessThanOrEqual(4);
    // Seen from the front, as a figure's face is, +X is on the left, and from behind on the right.
    const aside = target.add(new Vector3(0.3, 0, 0));
    stage.camera.alpha = Math.PI / 2;
    expect(spotOf(aside).x).toBeLessThan(middle.x - 4);
    stage.camera.alpha = -Math.PI / 2;
    expect(spotOf(aside).x).toBeGreaterThan(middle.x + 4);
    const far = spotOf(aside).x - middle.x;
    stage.camera.radius /= 2;
    expect(spotOf(aside).x - middle.x).toBeCloseTo(2 * far, -1);
    expect(stage.labelSpots(WIDTH, HEIGHT)[0]!.y).toBeLessThan(HEIGHT / 2);
  });
});
