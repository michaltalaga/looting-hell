// @vitest-environment jsdom
import type { Mesh } from "@babylonjs/core";
import { VertexBuffer } from "@babylonjs/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MusterChoiceModel } from "../../../../src/application/view/viewModel";
import { babylonCamps } from "../../../../src/presentation/camp/babylon/babylonCamp";
import { pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import { neverJumps } from "../../../../src/presentation/camp/framePace";
import { musterAtGate } from "../../../../src/presentation/muster/musterAtGate";
import type { MusterView } from "../../../../src/presentation/muster/musterView";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import type { Box } from "../../../../src/presentation/space/spot";
import { pageView } from "../../../../src/presentation/dom/ui/pageView";
import { nowhere, placeAt } from "../../support/placeAt";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { CAMP_CLIPS, LOOK, PICTURES } from "../camp/campFixtures";
import { NullStage } from "../camp/nullStage";
import { choice, hurt } from "./musterModels";

const FRAME_TIME = 100;
/** Frames enough to have everybody made ready, or to walk there. */
const LONG = 45;
/** Whoever comes back turns round in their place, a step past it and back where there is no room beside somebody. */
const TURNS_ROUND = 15;
const BENCH = "/camp/bench.glb";

let art = smoothArt;
let stage: NullStage;
let view: MusterView;
let pressed: MusterChoiceModel[];
let asked: string[];
/** The mission's sheet over the picture, as large as it is now. */
let sheet: Box;
/** The view on the page. */
let page: HTMLElement;

const read = (url: string) => {
  asked.push(url);
  return Promise.resolve(url === CAMP_CLIPS ? tinyClips(["idle", "sit"]) : url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};
const show = async (choices: readonly MusterChoiceModel[], still = false) => {
  view = musterAtGate({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read }, drawn: art.camp }), still: () => still, pace: neverJumps })({ look: LOOK, pictures: PICTURES }, { room: nowhere(), sheet: placeAt(() => sheet), press: (each) => pressed.push(each) });
  page = elementOf(view.piece);
  document.body.append(page);
  view.show(choices);
  await draw(LONG);
};
const draw = (frames: number) => stage.draw(frames, FRAME_TIME);
/** Has them set out, and tells whether that has been seen. */
const seenOnceSetOut = () => {
  let isSeen = false;
  void view.setOut().then(() => {
    isSeen = true;
  });
  return () => isSeen;
};
const button = (id: string) => page.querySelector<HTMLButtonElement>(`[data-fighter="${id}"]`);

/** Everybody drawn, by how far from the gate they stand, nearest the viewer first: where, how much light they show, and whether they walk. */
function drawn() {
  const bodies = stage.scene.meshes.filter((mesh) => mesh.name.endsWith("body") && (mesh as Mesh).thinInstanceCount > 0) as Mesh[];
  const all = bodies.flatMap((mesh) => {
    const colours = (mesh.getVerticesData(VertexBuffer.ColorInstanceKind) ?? mesh.getVerticesData(VertexBuffer.ColorKind) ?? []) as readonly number[];
    // Read from what is drawn: Babylon's own list of the matrices is kept from the first time it is asked for.
    const matrices = mesh._thinInstanceDataStorage.matrixData ?? [];
    return Array.from({ length: mesh.thinInstanceCount }, (_, index) => ({ z: matrices[index * 16 + 14] ?? Number.NaN, lit: colours[index * 4] ?? Number.NaN }));
  });
  return all.toSorted((one, other) => one.z - other.z);
}

beforeEach(() => {
  stage = new NullStage(1200, 800);
  pressed = [];
  asked = [];
  sheet = new DOMRect(18, 12, 316, 270);
});
afterEach(async () => {
  view.dispose();
  await stage.leave();
});

describe.each([["ordinary 3D", smoothArt], ["pixel art", pixelArt(3)]])("picking a team before the gate in %s", (_, drawnIn) => {
  beforeAll(() => {
    art = drawnIn;
  });

  it("stands those who go in front in the light, the rest behind in the dark, each with a button", async () => {
    await show([choice("a", { leader: true, checked: true }), choice("b"), choice("c")]);
    expect(page.dataset["state"]).toBe("ready");
    const [goes, ...stay] = drawn();
    expect(stay).toHaveLength(2);
    expect(stay[0]!.z - goes!.z).toBeGreaterThan(2);
    expect(goes!.lit).toBeCloseTo(1);
    for (const { lit } of stay) expect(lit).toBeLessThan(0.5);
    button("b")?.click();
    expect(pressed.map(({ fighterId }) => fighterId)).toEqual(["b"]);
  });
});

describe("the band before the gate as a team is picked", () => {
  beforeAll(() => {
    art = smoothArt;
  });

  it("has whoever is sent walk forward out of the dark", async () => {
    await show([choice("a"), choice("b")]);
    const before = drawn();
    view.show([choice("a"), choice("b", { checked: true })]);
    await draw(6);
    const onTheWay = drawn();
    expect(onTheWay[0]!.z).toBeLessThan(before[0]!.z - 0.3);
    expect(onTheWay[0]!.lit).toBeGreaterThan(before[0]!.lit);
    await draw(LONG);
    const there = drawn();
    expect(there[0]!.z).toBeLessThan(onTheWay[0]!.z - 0.3);
    expect(there[0]!.lit).toBeCloseTo(1);
    expect(there[1]!.z).toBeCloseTo(before[1]!.z, 1);
  });

  it("goes on having them walk as the bill makes the mission's sheet longer, and leaves everybody else where they are", async () => {
    await show([choice("a"), choice("b"), choice("c")]);
    view.show([choice("a"), choice("b", { checked: true }), choice("c")]);
    await draw(6);
    const onTheWay = drawn();
    sheet = new DOMRect(18, 12, 316, 420);
    stage.resized();
    await draw(1);
    for (const [index, { z }] of drawn().entries()) expect(Math.abs(z - onTheWay[index]!.z)).toBeLessThan(0.5);
    await draw(LONG);
    expect(drawn()[0]!.z).toBeLessThan(onTheWay[0]!.z - 0.3);
  });

  it("has whoever is called back walk home into the dark, where the others stand", async () => {
    await show([choice("a"), choice("b", { checked: true })]);
    view.show([choice("a"), choice("b")]);
    await draw(LONG + TURNS_ROUND);
    const [one, other] = drawn();
    expect(one!.z).toBeCloseTo(other!.z, 0);
    expect(one!.lit).toBeCloseTo(other!.lit);
  });

  it("puts them there at once for whoever wants no motion", async () => {
    await show([choice("a"), choice("b")], true);
    const before = drawn();
    view.show([choice("a"), choice("b", { checked: true })]);
    await draw(1);
    expect(drawn()[0]!.z).toBeLessThan(before[0]!.z - 2);
  });

  it("shows whoever is pointed at more light, but not the hurt, who can't go", async () => {
    await show([choice("a"), hurt("b")]);
    const before = Math.max(...drawn().map(({ lit }) => lit));
    button("b")!.dispatchEvent(new Event("pointerenter"));
    await draw(1);
    expect(Math.max(...drawn().map(({ lit }) => lit))).toBeCloseTo(before);
    button("a")!.dispatchEvent(new Event("pointerenter"));
    await draw(1);
    expect(Math.max(...drawn().map(({ lit }) => lit))).toBeGreaterThan(before + 0.2);
    button("a")!.dispatchEvent(new Event("pointerleave"));
    await draw(1);
    expect(Math.max(...drawn().map(({ lit }) => lit))).toBeCloseTo(before);
  });

  it("lights up whoever may go while they are pointed at, on them or on their button, and draws no ring; a click on them is one on the button", async () => {
    await show([choice("a"), hurt("b")]);
    const covering = (id: string) => page.querySelector<HTMLElement>(`[data-covers="fighter ${id}"]`)!;
    expect([covering("a"), covering("b")].map(({ classList }) => classList.contains("unlit"))).toEqual([false, true]);
    for (const over of [button("a")!, covering("a")]) {
      over.dispatchEvent(new Event("pointerenter"));
      expect([covering("a"), button("a")!].every(({ classList }) => classList.contains("pointed"))).toBe(true);
      await draw(1);
      expect(stage.scene.meshes.filter((mesh) => mesh.name.includes("ring") && mesh.isEnabled())).toEqual([]);
      over.dispatchEvent(new Event("pointerleave"));
      expect(covering("a").classList.contains("pointed")).toBe(false);
    }
    covering("a").click();
    covering("b").click();
    expect(pressed.map(({ fighterId }) => fighterId)).toEqual(["a"]);
  });

  it("sits the hurt on benches, and brings none for a band that is whole", async () => {
    await show([choice("a"), choice("b")]);
    expect(asked).not.toContain(BENCH);
    view.show([choice("a"), hurt("b")]);
    await draw(LONG);
    expect(asked).toContain(BENCH);
    expect(button("b")!.disabled).toBe(true);
    expect(button("a")!.disabled).toBe(false);
  });

  it("has those who go walk off to the gate, the viewer after them, while the others stay", async () => {
    await show([choice("a", { checked: true }), choice("b", { checked: true }), choice("c")]);
    const [viewer, before] = [stage.scene.activeCamera!, drawn()];
    const lookedFrom = viewer.globalPosition.z;
    const isSeen = seenOnceSetOut();
    await draw(2);
    expect(isSeen()).toBe(false);
    for (let frames = 0; frames < LONG * 4 && !isSeen(); frames += 1) await draw(1);
    expect(isSeen()).toBe(true);
    const [stays, ...gone] = drawn();
    expect(stays!.z).toBeCloseTo(before[2]!.z, 1);
    for (const { z } of gone) expect(z).toBeGreaterThan(before[2]!.z + 2);
    expect(viewer.globalPosition.z).toBeGreaterThan(lookedFrom + 2);
  });

  it("keeps nobody waiting where nobody sets out, or no motion is wanted", async () => {
    await show([choice("a")]);
    await view.setOut();
    view.dispose();
    await stage.leave();
    stage = new NullStage(1200, 800);
    await show([choice("a", { checked: true })], true);
    const before = drawn();
    await view.setOut();
    await draw(1);
    expect(drawn()[0]!.z).toBeCloseTo(before[0]!.z);
  });

  it("lets whoever waits for them go on once it is gone itself", async () => {
    await show([choice("a", { checked: true })]);
    const isSeen = seenOnceSetOut();
    view.dispose();
    await draw(1);
    expect(isSeen()).toBe(true);
  });

  it("drops whoever left the band, and names nobody's price where many stand close", async () => {
    const many = Array.from({ length: 16 }, (_, index) => choice(`f${index}`));
    await show(many);
    expect(page.classList.contains("crowded")).toBe(true);
    view.show(many.slice(0, 3));
    await draw(1);
    expect(page.classList.contains("crowded")).toBe(false);
    expect(page.querySelectorAll("[data-fighter]")).toHaveLength(3);
    expect(page.querySelectorAll("[data-covers]")).toHaveLength(3);
    expect(drawn()).toHaveLength(3);
  });
});
