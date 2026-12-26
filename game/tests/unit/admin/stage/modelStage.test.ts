import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Color3, NullEngine, PBRMaterial, Vector3 } from "@babylonjs/core";
import type { Mesh, TransformNode } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ModelLoader } from "../../../../admin/stage/figure.ts";
import { ModelStage } from "../../../../admin/stage/modelStage.ts";
import { FULL, pixelVersion } from "./fakeVersions.ts";
import { tinyClips, tinyFigure, tinyJoined, tinyPart } from "./tinyModels.ts";

/** A prop's width, in metres: much wider than a fighter. */
const HOUSE_WIDTH = 6;
/** One of the game's own fighters, who falls as one does: the tiny figure only turns. */
const FIGHTER = "models/trial/dressed/smooth/rioter.glb";
/** Another, on the same bones and stout. */
const STOUT_ONE = "models/trial/dressed/smooth/brute.glb";
const FILES: Record<string, Uint8Array> = {
  "/figure.glb": tinyFigure(),
  "/part.glb": tinyPart(),
  "/coat.glb": tinyFigure(["coat"], undefined, "stout"),
  "/house.glb": tinyPart(HOUSE_WIDTH),
  "/hole.glb": tinyPart(HOUSE_WIDTH, -1),
  "/joined.glb": tinyJoined(["hood", "dress", "body", "sash"]),
  "/joined-anew.glb": tinyJoined(["hood", "body"]),
  "/fighter.glb": new Uint8Array(readFileSync(join(import.meta.dirname, "../../../../public", FIGHTER))),
  "/stout-one.glb": new Uint8Array(readFileSync(join(import.meta.dirname, "../../../../public", STOUT_ONE))),
  "/broken.glb": new Uint8Array([1, 2, 3]),
  "/band/mob/hag/fighter.glb": tinyFigure(undefined, "../../woman.clips.glb"),
  "/band/mob/brute/fighter.glb": tinyFigure(undefined, "../../woman.clips.glb"),
  "/band/woman.clips.glb": tinyClips(["idle", "run"]),
  "/band/mob/lost/fighter.glb": tinyFigure(undefined, "../../nowhere.clips.glb"),
};

let engine: NullEngine;
let stage: ModelStage;
let reads: string[];

const loader: ModelLoader = (url) => {
  reads.push(url);
  const file = FILES[url];
  return file ? Promise.resolve(file) : Promise.reject(new Error("no such file"));
};

beforeEach(() => {
  engine = new NullEngine();
  reads = [];
  stage = new ModelStage(engine, loader, FULL.look);
});

afterEach(() => {
  stage.dispose();
  engine.dispose();
});

const IDLE = { id: "idle", label: "Idle", clip: "idle" };
const FRAME_MS = 16;
/** How long the tiny figure's clips last, and more than a figure ever rests after a move. */
const CLIP_MS = 1000;
const REST_AT_MOST_MS = 1500;
const offered = () => stage.moves().map((move) => move.id);
const playing = () => stage.scene.animationGroups.filter((group) => group.isPlaying).map((group) => group.name);
const enabledMeshes = () => stage.scene.meshes.filter((mesh) => mesh.isEnabled() && mesh.getTotalVertices() > 0 && mesh.name !== "ground").map((mesh) => mesh.name);
/** All that a stage finds when every spot of the picture is pointed at. */
function partsSeen(): Set<string | null> {
  stage.render();
  const [width, height, steps] = [engine.getRenderWidth(), engine.getRenderHeight(), 40];
  const spots = Array.from({ length: (steps + 1) ** 2 }, (_, index) => [index % (steps + 1), Math.floor(index / (steps + 1))] as const);
  return new Set(spots.map(([x, y]) => stage.partAt((width * x) / steps, (height * y) / steps)));
}
const roots = () => stage.scene.rootNodes.filter((node) => node.name === "__root__") as TransformNode[];

describe("the model stage", () => {
  it("stands figures in a row, showing only the meshes asked for, in their colours", async () => {
    expect(await stage.show([{ model: "/figure.glb", show: ["body"], tints: { body: "#ff0000" } }, { model: "/figure.glb" }])).toEqual([]);
    expect(enabledMeshes().sort()).toEqual(["body", "body", "head"]);
    const [first, second] = roots().map((root) => root.position.x);
    expect(first).not.toBe(0);
    expect(second).toBe(-first!);
    // glTF models face +Z: the camera stands on that side to see their fronts.
    expect(stage.camera.position.z).toBeGreaterThan(0);
    const tinted = stage.scene.meshes.find((mesh) => mesh.name === "body" && mesh.material instanceof PBRMaterial && mesh.material.albedoColor.g === 0);
    expect(tinted).toBeDefined();
    expect(reads).toEqual(["/figure.glb"]);
  });

  it("hangs parts at the bones named, and says which bones a figure lacks", async () => {
    const problems = await stage.show([{ model: "/figure.glb", attached: [{ model: "/part.glb", bone: "socket_hand_r" }, { model: "/part.glb", bone: "tail" }] }]);
    expect(problems).toHaveLength(1);
    const blade = stage.scene.meshes.find((mesh) => mesh.name === "blade");
    let parent = blade?.parent;
    while (parent && parent.name !== "socket_hand_r") parent = parent.parent;
    expect(parent?.name).toBe("socket_hand_r");
  });

  it("knows what part of a figure is at a spot of the picture, as the figure names it, and none beside it", async () => {
    await stage.show([{ model: "/figure.glb", show: ["body"], part: "skin", attached: [{ model: "/part.glb", bone: "socket_hand_r", part: "hand" }] }]);
    expect(partsSeen()).toEqual(new Set([null, "skin", "hand"]));
  });

  it("knows the parts of a figure joined into one mesh by the pieces its model names", async () => {
    await stage.show([{ model: "/joined.glb", pieces: { hood: "head.hat", dress: "clothes.main", body: "skin" } }]);
    expect(partsSeen()).toEqual(new Set([null, "head.hat", "clothes.main", "skin"]));
  });

  it("dresses a figure in models that move with its own bones, leaving out what they cover, all as stout as asked", async () => {
    const dressed = { model: "/figure.glb", hide: ["head"], worn: [{ model: "/coat.glb", tints: { coat: "#804020" } }], shapes: { stout: 0.5 }, exactColours: true };
    expect(await stage.show([dressed])).toEqual([]);
    expect(enabledMeshes().sort()).toEqual(["body", "coat"]);
    expect(stage.triangles()).toBe(2);
    const [body, coat] = ["body", "coat"].map((name) => stage.scene.meshes.find((mesh) => mesh.name === name)!);
    const hips = body!.skeleton!.bones.find((bone) => bone.name === "hips")!.getTransformNode();
    expect(coat!.skeleton!.bones.find((bone) => bone.name === "hips")!.getTransformNode()).toBe(hips);
    // The clip turns the figure's own hips, which the coat follows, not the coat's.
    const turned = stage.scene.animationGroups.filter((group) => group.isPlaying).flatMap((group) => group.targetedAnimations.map(({ target }) => target as TransformNode));
    expect(turned).toContain(hips);
    expect(coat!.morphTargetManager!.getTarget(0).influence).toBeCloseTo(0.5);
    expect((coat!.material as PBRMaterial).albedoColor.equalsWithEpsilon(Color3.FromHexString("#804020").toLinearSpace(), 1e-4)).toBe(true);
  });

  it("looks from where it was left while the same figure is dressed otherwise, and afresh at another", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    stage.camera.radius = 0.5;
    await stage.show([{ model: "/figure.glb", worn: [{ model: "/coat.glb" }] }]);
    expect(stage.camera.radius).toBe(0.5);
    await stage.show([{ model: "/joined.glb", body: "/figure.glb" }]);
    await stage.show([{ model: "/joined-anew.glb", body: "/figure.glb" }]);
    expect(stage.camera.radius).toBe(0.5);
    await stage.show([{ model: "/part.glb" }]);
    expect(stage.camera.radius).not.toBe(0.5);
  });

  it("looks on as another stage did at the same, and only from the same side at more of it", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    stage.camera.radius = 0.5;
    stage.camera.alpha = 0.3;
    stage.play("walk");
    const other = new ModelStage(engine, loader, FULL.look);
    other.lookAs(stage.sight!);
    await other.show([{ model: "/figure.glb" }]);
    expect(other.camera).toMatchObject({ radius: 0.5, alpha: 0.3 });
    expect(other.playing()).toBe("walk");
    const more = new ModelStage(engine, loader, FULL.look);
    more.lookAs(stage.sight!);
    await more.show([{ model: "/figure.glb" }, { model: "/house.glb" }]);
    expect(more.camera.alpha).toBe(0.3);
    expect(more.camera.radius).toBeGreaterThan(0.5);
    other.dispose();
    more.dispose();
  });

  it("takes in all of what another stage's was made as, larger or smaller, unless the user had come nearer", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    const framed = stage.camera.radius;
    stage.camera.alpha = 0.3;
    const larger = new ModelStage(engine, loader, FULL.look);
    larger.lookAs(stage.sight!);
    await larger.show([{ model: "/house.glb" }]);
    expect(larger.camera.alpha).toBe(0.3);
    expect(larger.camera.radius).toBeGreaterThan(framed);
    larger.dispose();
  });

  it("looks closely at a thing in focus, from near enough to see it and the hand that holds it", async () => {
    const holding = (inFocus: boolean) => ({ model: "/figure.glb", attached: [{ model: "/part.glb", bone: "socket_hand_r", inFocus }] });
    await stage.show([holding(false)]);
    const whole = { radius: stage.camera.radius, height: stage.camera.target.y };
    await stage.show([{ model: "/part.glb" }]);
    await stage.show([holding(true)]);
    expect(stage.camera.target.y).toBeGreaterThan(whole.height);
    expect(stage.camera.target.y).toBeCloseTo(1.4, 1);
    expect(stage.camera.radius).toBeLessThan(whole.radius);
  });

  it("aims at the figure itself, however far what it holds reaches, with room for all of it", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    const bare = { x: stage.camera.target.x, z: stage.camera.target.z, radius: stage.camera.radius };
    await stage.show([{ model: "/part.glb" }]);
    await stage.show([{ model: "/figure.glb", attached: [{ model: "/house.glb", bone: "socket_hand_r", offset: [0, 0, 2] }] }]);
    expect(stage.camera.target.z).toBeCloseTo(bare.z);
    expect(stage.camera.radius).toBeGreaterThan(bare.radius);
  });

  it("looks at a thing in focus from beside the hand that holds it, and close again in another version, whose hand is elsewhere", async () => {
    const holding = { model: "/figure.glb", attached: [{ model: "/part.glb", bone: "socket_hand_r", inFocus: true }] };
    await stage.show([holding]);
    // Seen from the front, a figure has its right hand on the left, where +X is.
    expect(stage.camera.position.x).toBeGreaterThan(stage.camera.target.x);
    const front = { alpha: stage.camera.alpha, radius: stage.camera.radius };
    stage.camera.alpha += 1;
    stage.camera.radius *= 3;
    const other = new ModelStage(engine, loader, FULL.look);
    other.lookAs(stage.sight!);
    await other.show([holding]);
    expect(other.camera.alpha).toBeCloseTo(front.alpha + 1);
    expect(other.camera.radius).toBeCloseTo(front.radius);
    other.resetView();
    expect(other.camera.alpha).toBeCloseTo(front.alpha);
    other.dispose();
  });

  it("keeps a figure out of sight until all it wears and holds is there, with what stood there before still shown", async () => {
    let arrive: (file: Uint8Array) => void = () => undefined;
    const slow = new ModelStage(engine, (url) => (url === "/part.glb" ? new Promise((resolve) => (arrive = resolve)) : loader(url)), FULL.look);
    const seen = () => slow.scene.meshes.filter((mesh) => mesh.isEnabled() && mesh.getTotalVertices() > 0 && mesh.name !== "ground").map((mesh) => mesh.name);
    await slow.show([{ model: "/coat.glb" }]);
    const showing = slow.show([{ model: "/figure.glb", attached: [{ model: "/part.glb", bone: "socket_hand_r" }] }]);
    await expect.poll(() => slow.scene.meshes.some((mesh) => mesh.name === "head")).toBe(true);
    expect(seen()).toEqual(["coat"]);
    arrive(tinyPart());
    await showing;
    expect(seen().sort()).toEqual(["blade", "body", "head"]);
    slow.dispose();
  });

  it("gives a wide figure room, so the one beside it stands clear of it", async () => {
    await stage.show([{ model: "/house.glb" }, { model: "/figure.glb" }]);
    const [house, figure] = roots().map((root) => root.getHierarchyBoundingVectors(true));
    expect(house!.min.x).toBeGreaterThan(figure!.max.x);
    expect(house!.max.x - house!.min.x).toBeCloseTo(HOUSE_WIDTH);
  });

  it("stands what belongs under the ground on it, where it can be seen", async () => {
    await stage.show([{ model: "/hole.glb" }, { model: "/house.glb" }]);
    for (const root of roots()) expect(root.getHierarchyBoundingVectors(true).min.y).toBeCloseTo(0);
  });

  it("shows a part on its own, framed by the camera", async () => {
    await stage.show([{ model: "/part.glb" }]);
    expect(enabledMeshes()).toEqual(["blade"]);
    expect(stage.camera.radius).toBeGreaterThan(0);
    expect(stage.camera.radius).toBeLessThan(10);
  });

  it("brings the camera back to the front of what it shows, after it was turned and moved away", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    const front = { alpha: stage.camera.alpha, beta: stage.camera.beta, radius: stage.camera.radius };
    stage.camera.alpha += 2;
    stage.camera.beta = 3;
    stage.camera.radius *= 5;
    stage.resetView();
    expect(stage.camera.alpha).toBeCloseTo(front.alpha);
    expect(stage.camera.beta).toBeCloseTo(front.beta);
    expect(stage.camera.radius).toBeCloseTo(front.radius);
  });

  it("offers a move for each clip of its figures, and plays the one chosen", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    expect(offered()).toEqual(["idle", "walk"]);
    expect(playing()).toEqual(["idle"]);
    stage.play("walk");
    expect(playing()).toEqual(["walk"]);
    await stage.show([{ model: "/figure.glb" }]);
    expect(playing()).toEqual(["walk"]);
    expect(stage.playing()).toBe("walk");
  });

  it("has figures that make the same move over and over make it each in its own time, and one that ends all together", async () => {
    const figure = { model: "/figure.glb", moves: [IDLE, { id: "death", label: "Death", clip: "walk", ends: true }] };
    await stage.show([figure, figure, figure]);
    const frames = () => stage.scene.animationGroups.filter((group) => group.isPlaying).map((group) => Math.round(group.getCurrentFrame()));
    expect(frames()).toHaveLength(3);
    expect(new Set(frames()).size).toBe(3);
    stage.play("death");
    expect(new Set(frames()).size).toBe(1);
  });

  it("offers only the moves its figures are shown making and have clips for, each making them its own way", async () => {
    const stander = { model: "/figure.glb", moves: [IDLE, { id: "attack", label: "Attack", clip: "idle" }, { id: "swim", label: "Swim", clip: "swim" }] };
    const walker = { model: "/figure.glb", moves: [IDLE, { id: "attack", label: "Charge", clip: "walk" }, { id: "march", label: "March", clip: "walk" }] };
    await stage.show([stander, walker]);
    expect(stage.moves().map((move) => move.label)).toEqual(["Idle", "Attack", "March"]);
    stage.play("attack");
    expect(playing()).toEqual(["idle", "walk"]);
    // The first can't march, so it stands idle meanwhile.
    stage.play("march");
    expect(playing()).toEqual(["idle", "walk"]);
    await stage.show([stander]);
    expect(stage.playing()).toBe("idle");
    expect(playing()).toEqual(["idle"]);
  });

  it("offers no move of what only stands by for scale, which goes on standing", async () => {
    const byIt = { model: "/figure.glb", forScale: true };
    await stage.show([{ model: "/house.glb" }, byIt]);
    expect(offered()).toEqual([]);
    expect(playing()).toEqual(["idle"]);
    await stage.show([{ model: "/figure.glb" }, byIt]);
    stage.play("walk");
    expect(playing().sort()).toEqual(["idle", "walk"]);
  });

  it("has its look dress what a figure wears, what it holds and scenery each as such, before it is said to stand there", async () => {
    const pixel = pixelVersion();
    const dressing = new ModelStage(engine, loader, pixel.look);
    await dressing.show([{ model: "/figure.glb", worn: [{ model: "/coat.glb" }], attached: [{ model: "/part.glb", bone: "socket_hand_r" }] }, { model: "/house.glb", scenery: "building" }]);
    expect(pixel.told.dressed).toEqual(["body body", "body head", "body coat", "held blade", "building blade"]);
    expect(pixel.told.stood).toHaveLength(1);
    expect(pixel.told.stood[0]!.meshes.map((mesh) => mesh.name)).toEqual(expect.arrayContaining(["body", "head", "coat", "blade"]));
    expect(pixel.told.stood[0]!.bodies.length).toBeGreaterThan(0);
    dressing.dispose();
    expect(pixel.told.standing).toBe(0);
  });

  it("stays a moment as a move that ends leaves it, then makes it again", async () => {
    await stage.show([{ model: "/figure.glb", moves: [IDLE, { id: "death", label: "Death", clip: "walk", ends: true }] }]);
    stage.play("death");
    // Time goes by a frame's worth at each frame drawn, for the clips and the stage alike.
    stage.scene.useConstantAnimationDeltaTime = true;
    engine.getDeltaTime = () => FRAME_MS;
    const seen: boolean[] = [];
    for (let time = 0; time < 2 * (CLIP_MS + REST_AT_MOST_MS); time += FRAME_MS) {
      stage.render();
      seen.push(playing().includes("walk"));
    }
    const changes = seen.filter((now, frame) => frame > 0 && now !== seen[frame - 1]).length;
    expect(seen[0]).toBe(true);
    expect(changes).toBeGreaterThanOrEqual(2);
    expect(seen.filter((now) => !now).length * FRAME_MS).toBeGreaterThan(500);
    stage.play("idle");
    for (let time = 0; time < CLIP_MS + REST_AT_MOST_MS; time += FRAME_MS) stage.render();
    expect(playing()).toEqual(["idle"]);
  });

  it("has its figures make moves worked by code, over what stood there before them, each over and over until another is chosen", async () => {
    const told: string[] = [];
    let left = 0;
    const work = (id: string, seconds: number) => ({
      id,
      label: id,
      begin: (mesh: Mesh, before: Mesh | null) => {
        told.push(`${id} begins on ${mesh.name}${before ? `, over ${before.name}` : ""}`);
        left = seconds;
        return { update: (passed: number) => (left -= passed) > 0, end: () => told.push(`${id} ends`) };
      },
    });
    await stage.show([{ model: "/house.glb", worked: [work("stands", 0), work("rises", 1)], before: "/joined.glb" }, { model: "/figure.glb", forScale: true }]);
    expect([offered(), stage.playing(), told]).toEqual([["stands", "rises"], "stands", ["stands begins on blade, over joined"]]);
    // What stood there before is out of sight, unless a move shows it.
    expect(enabledMeshes().sort()).toEqual(["blade", "body", "head"]);
    stage.play("rises");
    expect(told.splice(0).slice(1)).toEqual(["stands ends", "rises begins on blade, over joined"]);
    engine.getDeltaTime = () => FRAME_MS;
    for (let time = 0; time < CLIP_MS + REST_AT_MOST_MS; time += FRAME_MS) stage.render();
    expect(told.splice(0)).toEqual(["rises ends", "rises begins on blade, over joined"]);
    await stage.show([{ model: "/figure.glb" }]);
    expect(told).toEqual(["rises ends"]);
    expect(playing()).toEqual(["idle"]);
  });

  it("lays whoever falls on the ground, not in it, and stands them on it again", async () => {
    await stage.show([{ model: "/fighter.glb", moves: [IDLE, { id: "death", label: "Death", clip: "death", ends: true }] }]);
    stage.scene.useConstantAnimationDeltaTime = true;
    const raised = () => {
      stage.render();
      return roots()[0]!.position.y;
    };
    expect(raised()).toBeCloseTo(0, 2);
    stage.play("death");
    const falling = Array.from({ length: (2 * CLIP_MS) / FRAME_MS }, raised);
    expect(falling[0]).toBeCloseTo(0, 2);
    // By as much as it is thicker than the body its moves were made for.
    expect(Math.max(...falling)).toBeGreaterThan(0.05);
    expect(Math.max(...falling)).toBeLessThan(0.3);
    stage.play("idle");
    raised();
    expect(raised()).toBeCloseTo(0, 2);
  });

  it("holds a stout figure's arms clear of it, further out than the same move has a slim one's", async () => {
    await stage.show([{ model: "/fighter.glb", moves: [IDLE] }, { model: "/stout-one.glb", moves: [IDLE] }]);
    stage.scene.useConstantAnimationDeltaTime = true;
    const reach = () => {
      stage.render();
      return roots().map((root) => {
        const [hand, hips] = ["hand_r", "pelvis"].map((bone) => root.getDescendants(false).find((node) => node.name === bone) as TransformNode);
        return Vector3.Distance(hand!.getAbsolutePosition(), hips!.getAbsolutePosition());
      });
    };
    reach();
    const [slim, stout] = reach();
    expect(stout! - slim!).toBeGreaterThan(0.03);
  });

  it("plays the clips figures share, read once from the file their models name, on each figure's own bones", async () => {
    expect(await stage.show([{ model: "/band/mob/hag/fighter.glb" }, { model: "/band/mob/brute/fighter.glb" }])).toEqual([]);
    expect(reads.filter((url) => url.endsWith(".clips.glb"))).toEqual(["/band/woman.clips.glb"]);
    expect(offered()).toEqual(["idle", "run"]);
    const playing = stage.scene.animationGroups.filter((group) => group.isPlaying);
    expect(playing).toHaveLength(2);
    const turned = playing.map((group) => group.targetedAnimations.map(({ target }) => (target as TransformNode).name));
    // Each figure's own hips, and nothing for the bone the figures lack.
    expect(turned).toEqual([["hips"], ["hips"]]);
    expect(playing[0]!.targetedAnimations[0]!.target).not.toBe(playing[1]!.targetedAnimations[0]!.target);
    await stage.show([]);
    expect(stage.scene.animationGroups.filter((group) => group.name === "run")).toEqual([]);
  });

  it("still shows a figure whose shared clips can't be read, and says so", async () => {
    const problems = await stage.show([{ model: "/band/mob/lost/fighter.glb" }]);
    expect(problems).toHaveLength(1);
    expect(enabledMeshes()).toHaveLength(2);
    expect(offered()).toEqual([]);
  });

  it("puts each label over its figure's head", async () => {
    await stage.show([{ model: "/figure.glb", label: "Left" }, { model: "/figure.glb" }, { model: "/figure.glb", label: "Right" }]);
    stage.render();
    const spots = stage.labelSpots(800, 600);
    expect(spots.map((spot) => spot.label)).toEqual(["Left", "Right"]);
    expect(spots[0]!.x).toBeLessThan(spots[1]!.x);
    // What it holds, however far it reaches, moves the label nowhere.
    const [bare] = spots;
    const pike = { model: "/house.glb", bone: "socket_hand_r" };
    await stage.show([{ model: "/figure.glb", label: "Left", attached: [pike] }, { model: "/figure.glb" }, { model: "/figure.glb", label: "Right" }]);
    stage.render();
    expect(stage.labelSpots(800, 600)[0]!.y).toBeCloseTo(bare!.y, 0);
  });

  it("says which models couldn't be read, and shows the rest", async () => {
    const problems = await stage.show([{ model: "/broken.glb" }, { model: "/missing.glb" }, { model: "/part.glb" }]);
    expect(problems).toHaveLength(2);
    expect(enabledMeshes()).toEqual(["blade"]);
  });

  it("replaces what it showed, and drops a show that was overtaken by a newer one", async () => {
    await stage.show([{ model: "/figure.glb" }]);
    const older = stage.show([{ model: "/figure.glb" }, { model: "/figure.glb" }]);
    await stage.show([{ model: "/part.glb" }]);
    await older;
    expect(enabledMeshes()).toEqual(["blade"]);
    await stage.show([]);
    expect(enabledMeshes()).toEqual([]);
    expect(stage.labelSpots(800, 600)).toEqual([]);
  });
});
