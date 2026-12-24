// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import type { AbstractMesh, Mesh, Scene, TargetCamera } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { roadCampScene } from "../../../../src/presentation/camp/babylon/roadCampScene";
import type { CampScene, CampSceneModel, CampTarget } from "../../../../src/presentation/camp/campScene";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { withCubeTextures } from "../../support/cubeTextures";
import { building, CAMP, CAMP_CLIPS, fighter, LOOK, PICTURES, settle, WOMAN } from "./campFixtures";

const SIZE = { width: 1200, height: 800 };
const CLIPS = Object.values(POSES).map(({ clip }) => clip);
/** So many frames let every figure be made ready, one a frame. */
const FRAMES = 12;

let engine: NullEngine;
let scene: CampScene;
let picks: CampTarget[];
let reads: string[];
let missing: string | null;
/** When the gate's model comes. */
let gate: Promise<void>;

const read = (url: string) => {
  reads.push(url);
  if (url === missing) return Promise.reject(new Error("no such model"));
  if (url === "/gate.glb") return gate.then(() => tinyPart(1));
  if (url === CAMP_CLIPS) return Promise.resolve(tinyClips(CLIPS));
  return Promise.resolve(url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};

/** Every timer turn draws one frame, as the render loop would. */
async function draw(frames = FRAMES): Promise<void> {
  for (let frame = 0; frame < frames; frame += 1) {
    await settle();
    engine._renderLoop();
  }
}

const drawn = (): Scene => {
  const [found] = engine.scenes;
  if (!found) throw new Error("No scene");
  return found;
};
const camera = () => drawn().activeCamera as TargetCamera;
const at = (selector: string) => {
  const found = scene.element.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
};
/** How many of a kind of mesh the graphics card draws, all their copies counted. */
const copiesOf = (named: (mesh: AbstractMesh) => boolean) => drawn().meshes.filter(named).reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0);
const bodies = () => copiesOf((mesh) => mesh.name.endsWith("body"));
const thing = (name: string) => drawn().transformNodes.find((node) => node.name === name && !node.isDisposed()) ?? null;

beforeEach(() => {
  picks = [];
  reads = [];
  missing = null;
  gate = Promise.resolve();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(SIZE.width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(SIZE.height);
  engine = withCubeTextures(new NullEngine({ renderWidth: SIZE.width, renderHeight: SIZE.height, textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 1 }));
  vi.spyOn(engine, "createDepthStencilTexture").mockImplementation((_size, _options, target) => target.texture as never);
  scene = roadCampScene(() => engine, read)({ look: LOOK, pictures: PICTURES }, (target) => picks.push(target));
  document.body.append(scene.element);
});

afterEach(async () => {
  scene.dispose();
  await vi.waitFor(() => expect(engine.isDisposed).toBe(true));
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the camp in 3D", () => {
  it("puts down the gate, the bridge, each building at its level and what stands where the band gathers", async () => {
    scene.show(CAMP);
    expect(scene.element.dataset["state"]).toBe("loading");
    await draw();
    expect(scene.element.dataset["state"]).toBe("ready");
    for (const model of ["/gate.glb", "/bridge.glb", "/smithy-1.glb", "/healer-1.glb", "/empty.glb", "/props/board.glb", "/camp/table.glb", "/props/rock.glb", "/bed.glb"]) expect(reads).toContain(model);
    // Raising a building changes only that building.
    reads = [];
    scene.show({ ...CAMP, buildings: [building("smithy", 2), building("healer", 1), building("shrine", 1, { status: "building" })] });
    await draw(2);
    expect(reads).toEqual(["/smithy-2.glb", "/site.glb"]);
  });

  it("draws everybody in the band, with what they hold unless their hands are busy", async () => {
    scene.show(CAMP);
    await draw();
    expect(bodies()).toBe(3);
    // Only the leader stands idle, pan in hand; one lies in bed, and one looks after them.
    expect(copiesOf((mesh) => mesh.name.includes("held") || mesh.name.endsWith("blade"))).toBe(1);
    scene.show({ ...CAMP, band: [...CAMP.band, fighter("d"), fighter("g", { recruitId: "ghost" })] });
    await draw();
    expect(bodies()).toBe(4);
    // Somebody with no figure can still be picked.
    expect(at('[data-fighter="g"]')).toBeTruthy();
  });

  it("has those whose bodies have no moves for the camp stand about, whatever the others do", async () => {
    vi.spyOn(LOOK, "figureOf").mockReturnValue({ ...WOMAN, campClips: null });
    scene.show(CAMP);
    await draw();
    expect(bodies()).toBe(3);
    expect(reads).not.toContain(CAMP_CLIPS);
    expect(copiesOf((mesh) => mesh.name.includes("held") || mesh.name.endsWith("blade"))).toBe(3);
  });

  it("reports what is clicked, and rings what is picked and what is pointed at", async () => {
    scene.show(CAMP);
    await draw(1);
    at('[data-plot="smithy"]').click();
    at('[data-fighter="c"]').click();
    at(".camp-hire").click();
    at(".board").click();
    expect(picks).toEqual([{ kind: "building", id: "smithy" }, { kind: "fighter", id: "c" }, { kind: "hire" }, { kind: "missions" }]);
    const ring = (name: string) => drawn().getMeshByName(`camp ring ${name}`);
    expect(ring("picked")?.isEnabled()).toBe(false);
    scene.show({ ...CAMP, selected: { kind: "fighter", id: "c" } });
    expect(at('[data-fighter="c"]').getAttribute("aria-pressed")).toBe("true");
    expect(ring("picked")?.isEnabled()).toBe(true);
    at('[data-plot="smithy"]').dispatchEvent(new Event("pointerenter"));
    expect(ring("pointed")?.isEnabled()).toBe(true);
    at('[data-plot="smithy"]').dispatchEvent(new Event("pointerleave"));
    expect(ring("pointed")?.isEnabled()).toBe(false);
  });

  it("lays each button over what it stands for, the band's before the buildings up the road", async () => {
    scene.show(CAMP);
    await draw();
    const across = (selector: string) => Number(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(at(selector).style.transform)?.[2]);
    expect(across('[data-fighter="a"]')).toBeGreaterThan(across('[data-plot="smithy"]'));
    expect(Number.parseFloat(at('[data-fighter="a"]').style.height)).toBeGreaterThan(Number.parseFloat(at('[data-fighter="b"]').style.height));
  });

  it("takes away the button of a fighter who left, and keeps the place to hire at", async () => {
    scene.show(CAMP);
    await draw(1);
    scene.show({ ...CAMP, band: CAMP.band.slice(0, 2) } satisfies CampSceneModel);
    expect(scene.element.querySelector('[data-fighter="c"]')).toBeNull();
    expect(scene.element.querySelector(".camp-hire")).not.toBeNull();
  });

  it("puts out a bed for each of the wounded and takes it in once they are well", async () => {
    scene.show({ ...CAMP, band: CAMP.band.map((member) => ({ ...member, recovering: true })) });
    await draw(1);
    expect(thing("bed 2")).not.toBeNull();
    scene.show(CAMP);
    expect(thing("bed 0")).not.toBeNull();
    expect(thing("bed 1")).toBeNull();
  });

  it("walks up the road with the wheel and back by dragging, no further than its ends", async () => {
    scene.show(CAMP);
    await draw(1);
    const start = camera().position.z;
    vi.spyOn(performance, "now").mockImplementation((() => {
      let now = 0;
      return () => (now += 100);
    })());
    at("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: -300, bubbles: true, cancelable: true }));
    await draw(20);
    expect(camera().position.z).toBeGreaterThan(start + 8);
    const pointer = (type: string, x: number, y: number) => at("canvas").dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }), { pointerId: 1 }));
    pointer("pointerdown", 600, 700);
    pointer("pointermove", 500, 0);
    pointer("pointermove", 400, -9000);
    pointer("pointerup", 400, -9000);
    await draw(30);
    expect(camera().position.z).toBeCloseTo(start, 1);
    expect(camera().position.x).toBeGreaterThan(1);
  });

  it("comes into sight whole: hidden and undrawn until everything in it is there", async () => {
    let bringGate = () => {};
    gate = new Promise((resolve) => {
      bringGate = resolve;
    });
    scene.show(CAMP);
    await draw();
    expect(scene.element.classList.contains("curtained")).toBe(true);
    expect(drawn().getFrameId()).toBe(0);
    bringGate();
    await draw(3);
    expect(scene.element.classList.contains("curtained")).toBe(false);
    expect(drawn().getFrameId()).toBeGreaterThan(0);
    // The buttons already lie where the camera shows their buildings.
    const plate = at('[data-plot="smithy"]').style.cssText;
    scene.show(CAMP);
    await draw(1);
    expect(at('[data-plot="smithy"]').style.cssText).toBe(plate);
    // What is raised later comes into a camp that stays in sight.
    scene.show({ ...CAMP, buildings: [building("smithy", 2)] });
    engine._renderLoop();
    expect(scene.element.classList.contains("curtained")).toBe(false);
  });

  it("shows what there is to a player who has waited long enough", async () => {
    gate = new Promise(() => undefined);
    scene.show(CAMP);
    let now = performance.now();
    vi.spyOn(performance, "now").mockImplementation(() => (now += 1000));
    await draw(13);
    expect(scene.element.classList.contains("curtained")).toBe(false);
    expect(scene.element.dataset["state"]).toBe("loading");
  });

  it("rests while it is put away", async () => {
    scene.show(CAMP);
    await draw(1);
    scene.setShown(false);
    const before = drawn().getRenderId();
    await draw(3);
    expect(drawn().getRenderId()).toBe(before);
    scene.setShown(true);
    await draw(1);
    expect(drawn().getRenderId()).toBeGreaterThan(before);
  });

  it("leaves what was picked as it is when the player turns to it", () => {
    expect(scene.opensOn(CAMP)).toBeNull();
    expect(scene.opensOn({ ...CAMP, selected: { kind: "hire" } })).toEqual({ kind: "hire" });
  });

  it("shows the rest of the camp when one model or figure can't be read", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    missing = "/gate.glb";
    scene.show(CAMP);
    await draw();
    expect(warned).toHaveBeenCalled();
    expect(scene.element.dataset["state"]).toBe("ready");
    expect(bodies()).toBe(3);
  });
});
