import { Matrix } from "@babylonjs/core";
import { describe, expect, it } from "vitest";
import type { FighterFigure } from "../../../../../src/presentation/battle/fighterFigure.ts";
import { bakedModel, drawnFighters, MAN, physicsScene } from "./physicsWorld.ts";

const FLOATS = 16;

describe("CrowdForEffects", () => {
  it("gives a drawn fighter's pose as the effects need it: its body, place, row and tinted parts", async () => {
    const scene = await physicsScene();
    const figure: FighterFigure = { ...MAN, show: ["body", "shirt"], tints: { shirt: "#ff0000" } };
    const { fighterCrowd, source } = await drawnFighters(scene, ["a", "b"], figure);
    const crowdPose = fighterCrowd.poseOf("b", figure)!;
    const pose = source.poseOf("b")!;
    expect(pose.body.parts).toEqual(crowdPose.body.parts.map((part) => part.mesh));
    expect(pose.placement.equals(crowdPose.placement)).toBe(true);
    expect(pose.row).toBe(crowdPose.row);
    const names = pose.wears.map((wear) => crowdPose.body.parts[wear.part]!.name);
    expect(names).toEqual(expect.arrayContaining(["body", "shirt"]));
    expect(names).toHaveLength(2);
    expect(pose.wears[names.indexOf("shirt")]!.color).toEqual([1, 0, 0, 1]);
    expect(pose.wears[names.indexOf("body")]!.color).toEqual([1, 1, 1, 1]);
  }, 60_000);

  it("gives the same body each time for one body model, so the effects build for it once", async () => {
    const { source } = await drawnFighters(await physicsScene(), ["a", "b"]);
    expect(source.poseOf("a")!.body).toBe(source.poseOf("b")!.body);
  }, 60_000);

  it("has no pose for a fighter the crowd doesn't draw, nor for one it hid: that one is the effects' now", async () => {
    const { crowd, source } = await drawnFighters(await physicsScene(), ["a", "b"]);
    expect(source.poseOf("nobody")).toBeUndefined();
    source.hide("a");
    expect(crowd.fighters().map((fighter) => fighter.id)).toEqual(["b"]);
    expect(source.poseOf("a")).toBeUndefined();
    expect(source.poseOf("b")).toBeDefined();
  }, 60_000);
});

describe("effectsBodyOf", () => {
  it("names the body after its model and keeps a bind pose and a recorded row for every bone", async () => {
    const model = await bakedModel(await physicsScene(), "woman");
    const { body, baked } = model;
    expect(body.id).toBe("woman");
    expect(body.boneNames).toHaveLength(baked.boneCount);
    expect(body.boneParents.filter((parent) => parent === -1).length).toBeGreaterThan(0);
    expect(body.boneParents.every((parent, bone) => parent < baked.boneCount && parent !== bone)).toBe(true);
    expect(body.bindPose).toHaveLength(baked.boneCount * FLOATS);
    expect(body.floatsPerRow).toBe((baked.boneCount + 1) * FLOATS);
    expect(body.rows).toBe(baked.parts[0]!.rows);
    expect(body.meshWorld.equals(baked.parts[0]!.world)).toBe(true);
    expect(Matrix.FromArray(body.bindPose, body.boneNames.indexOf("head") * FLOATS).getTranslation().y).toBeGreaterThan(1);
  }, 60_000);

  it("works for every body the game has: its parts share one recording of the bones", async () => {
    for (const id of ["man", "woman", "stocky-man", "old-woman", "stout-woman"]) {
      const { baked } = await bakedModel(await physicsScene(), id);
      for (const part of baked.parts) expect(part.rows, `${id} ${part.name}`).toBe(baked.parts[0]!.rows);
    }
  }, 120_000);
});
