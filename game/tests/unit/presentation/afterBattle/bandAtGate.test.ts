// @vitest-environment jsdom
import type { Mesh, TargetCamera } from "@babylonjs/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { figureOf } from "../../../../src/application/figures";
import type { AfterBattleView, Fought } from "../../../../src/presentation/afterBattle/afterBattleView";
import { bandAtGate } from "../../../../src/presentation/afterBattle/babylon/bandAtGate";
import { injured } from "../../../../src/presentation/battle/injuredFigure";
import { pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { CAMP_CLIPS, LOOK, PICTURES } from "../camp/campFixtures";
import { NullStage } from "../camp/nullStage";

const PATIENCE_MS = 15_000;
const FRAME_TIME = 100;
const SECOND = 10;
/** Frames enough to have everybody made ready, or to be done with whatever moves. */
const LONG = 25;
const CLIPS = ["idle", "get-up"];

const person = (id: string, fell: boolean, recruitId = "rioter"): Fought => ({ id, recruitId, lastingInjuries: [], scar: null, fell, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), tag: document.createElement("button") });

/** The made-up figure, its model's head being the patch that shows once an eye is lost. */
const onceBlinded: typeof LOOK.figureOf = (fighter) => {
  const figure = LOOK.figureOf(fighter);
  return figure && injured({ ...figure, show: ["body"], marks: { blinded: { adds: ["head"] } } }, fighter.lastingInjuries);
};

let art = smoothArt;
let stage: NullStage;
let view: AfterBattleView;
let fought: readonly Fought[];
let arrive: () => void;

const read = (url: string) => {
  if (url === "/gate.glb") return new Promise<Uint8Array>((resolve) => (arrive = () => resolve(tinyPart(1))));
  return Promise.resolve(url === CAMP_CLIPS ? tinyClips(CLIPS) : url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};
const show = (still = false) => {
  view = bandAtGate({ makeEngine: () => stage.engine, readModel: read, drawn: art.camp, still: () => still })({ look: { ...LOOK, figureOf: onceBlinded }, pictures: PICTURES }, fought);
  document.body.append(view.element);
};
const draw = (frames: number) => stage.draw(frames, FRAME_TIME);
const drawOpen = async () => {
  await draw(1);
  arrive();
  await draw(LONG);
};
const camera = () => (stage.scene.activeCamera as TargetCamera).position.clone();
/** The frame of its animation that everybody's body shows now. */
const frames = () => {
  const bodies = stage.scene.meshes.filter((mesh) => mesh.name.endsWith("body") && (mesh as Mesh).thinInstanceCount > 0) as Mesh[];
  return bodies.flatMap((mesh) => {
    const settings = (mesh.geometry?.getVerticesData("bakedVertexAnimationSettingsInstanced") ?? []) as readonly number[];
    return Array.from({ length: mesh.thinInstanceCount }, (_, index) => settings[index * 4 + 1] ?? Number.NaN);
  });
};
/** How many show a patch. */
const patched = () => stage.scene.meshes.filter((mesh) => mesh.name.endsWith("head")).reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0);
/** How everybody's body is held: whoever stands about breathes, and whoever lies still stays on one frame. */
const poses = async () => {
  const before = frames();
  await draw(1);
  return frames().map((frame, index) => (frame === before[index] ? frame : "breathing"));
};
/** How tall somebody is to the pointer, in pixels. */
const tall = (id: string) => Number.parseFloat(fought.find((each) => each.id === id)?.tag.style.height ?? "");

beforeEach(() => {
  stage = new NullStage(1200, 800);
  fought = [person("a", true), person("b", true), person("c", false)];
});
afterEach(async () => {
  view.dispose();
  await stage.leave();
});

describe.each([["ordinary 3D", smoothArt], ["pixel art", pixelArt(3)]])("the band before the gate in %s", { timeout: PATIENCE_MS }, (_, drawnIn) => {
  beforeAll(() => {
    art = drawnIn;
  });

  it("opens once everything is there, everybody with their tag on the page", async () => {
    show();
    let isOpen = false;
    void view.opened.then(() => (isOpen = true));
    await draw(LONG);
    expect(isOpen).toBe(false);
    arrive();
    await draw(LONG);
    expect(isOpen).toBe(true);
    expect(view.element.dataset["state"]).toBe("ready");
    expect(await poses()).toHaveLength(3);
    for (const { tag } of fought) expect(tag.isConnected && tag.style.transform !== "").toBe(true);
  });

  it("comes close to the one whose fate is awaited, and goes back to everybody after", async () => {
    show();
    await drawOpen();
    const before = camera();
    view.awaitFate("a");
    await draw(LONG);
    const close = camera();
    expect(close.subtract(before).length()).toBeGreaterThan(1);
    view.lookAtAll();
    await draw(LONG);
    expect(camera().subtract(before).length()).toBeLessThan(0.1);
  });

  it("goes there at once for whoever wants no motion", async () => {
    show(true);
    await drawOpen();
    view.awaitFate("b");
    await draw(1);
    const close = camera();
    await draw(SECOND);
    expect(camera().subtract(close).length()).toBeLessThan(0.01);
  });
});

describe("the fallen before the gate", { timeout: PATIENCE_MS }, () => {
  beforeAll(() => {
    art = smoothArt;
  });

  it("lie still until their own fate is awaited, stir then, and get up only if they live", async () => {
    show();
    await drawOpen();
    const lying = await poses();
    await draw(SECOND);
    expect(await poses()).toEqual(lying);

    view.awaitFate("a");
    await draw(4);
    const stirring = await poses();
    expect(stirring).not.toEqual(lying);
    // Only one of them does.
    expect(stirring.filter((pose) => lying.includes(pose)).length).toBeGreaterThanOrEqual(2);

    view.showFate("a", "dead");
    await draw(LONG);
    expect(await poses()).toEqual(lying);

    view.showFate("b", "recovered");
    await draw(LONG);
    // They stand as the one who never fell does, and the dead lies as before.
    expect((await poses()).filter((pose) => lying.includes(pose))).toHaveLength(3);
    expect(new Set(await poses()).size).toBe(2);
    expect(tall("b")).toBeGreaterThan(tall("a"));
  });

  it("show what marks them for good only once their fate is known, what they came with from the start", async () => {
    fought = [{ ...person("a", true), scar: "blinded" }, { ...person("b", false), lastingInjuries: ["blinded"] }];
    show();
    await drawOpen();
    expect(patched()).toBe(1);
    view.awaitFate("a");
    await draw(4);
    expect(patched()).toBe(1);
    view.showFate("a", "scarred");
    await draw(LONG);
    expect(patched()).toBe(2);
  });

  it("show a fate once, whatever is asked after it is known, and leave out whoever has no figure", async () => {
    fought = [person("a", true), person("ghost", true, "ghost")];
    show();
    await drawOpen();
    expect(await poses()).toHaveLength(1);
    view.showFate("a", "recovered");
    view.showFate("ghost", "dead");
    await draw(LONG);
    const standing = await poses();
    view.showFate("a", "dead");
    view.awaitFate("a");
    view.awaitFate("nobody");
    await draw(LONG);
    expect(await poses()).toEqual(standing);
  });
});
