// @vitest-environment jsdom
import type { AbstractMesh, Mesh, StandardMaterial, TargetCamera } from "@babylonjs/core";
import { Matrix, Vector3 } from "@babylonjs/core";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { babylonCamps } from "../../../../src/presentation/camp/babylon/babylonCamp";
import { pixelArt, smoothArt } from "../../../../src/presentation/camp/babylon/campArt";
import type { CampMoment } from "../../../../src/presentation/camp/campMoments";
import type { CampScene, CampSceneModel, CampTarget, ChalkMaker, SheetMaker, SheetsOver } from "../../../../src/presentation/camp/campScene";
import type { FramePace } from "../../../../src/presentation/camp/framePace";
import { keepsTime, neverJumps } from "../../../../src/presentation/camp/framePace";
import { HANDING_MOVES, movesOfThrowing } from "../../../../src/presentation/camp/loot/handing";
import { movesOf } from "../../../../src/presentation/camp/onFoot/carrying/moves";
import { liesIn } from "../../../../src/presentation/camp/onFoot/stretcher";
import { LADEN } from "../../../../src/presentation/camp/onFoot/rooms";
import { BED_MOVES } from "../../../../src/presentation/camp/onFoot/upAndDown";
import type { CampLook, Villager } from "../../../../src/presentation/camp/road/campLook";
import { aboveOf } from "../../../../src/presentation/camp/road/campView";
import { graveOf } from "../../../../src/presentation/camp/road/cemetery";
import type { Room } from "../../../../src/presentation/camp/road/missionBoard";
import { POSES } from "../../../../src/presentation/camp/road/poses";
import { layRoad } from "../../../../src/presentation/camp/road/roadPlan";
import { NOTHING_SEEN } from "../../../../src/presentation/camp/road/seenBand";
import { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";
import { roadCampScene } from "../../../../src/presentation/camp/view/roadCampScene";
import type { ClientModel, HaulModel, LootLineModel } from "../../../../src/application/view/haulModel";
import type { SheetSight } from "../../../../src/presentation/board/missionBoardView";
import { pageView } from "../../../../src/presentation/dom/ui/pageView";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { box } from "../../../../src/presentation/ui/pieces";
import { Place } from "../../../../src/presentation/ui/place";
import { BEFORE_ANY_CAMP, CAMP_PLACES } from "../../support/campPlaces";
import { tinyClips, tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { building, CAMP, CAMP_CLIPS, fighter, LOOK, mission, PICTURES, settle, SHEETS, WOMAN } from "./campFixtures";
import { NullStage } from "./nullStage";

const SIZE = { width: 1200, height: 800 };
const CLIPS = [...Object.values(POSES).map(({ clip }) => clip), ...BED_MOVES, ...[true, false].flatMap(liesIn), ...movesOf("front").all, ...movesOf("rear").all, ...HANDING_MOVES.receives, ...movesOfThrowing({ inArms: 0, inPack: [1] }), LADEN.stands.clip, LADEN.walk];
/** So many frames let everything that stands in the camp be measured, and then every figure be made ready, one a frame. */
const FRAMES = 24;

let art = smoothArt;
let stage: NullStage;
let scene: CampScene;
let picks: (CampTarget | null)[];
let reads: string[];
let missing: string | null;
/** When the gate's model comes. */
let gate: Promise<void>;
/** How the missions' sheets are drawn, and which were asked for. */
let drawSheets: SheetMaker;
let asked: string[][];
const sheets: SheetMaker = (missions) => {
  asked.push(missions.map(({ missionId }) => missionId));
  return drawSheets(missions);
};
/** What was chalked on the board that counts missions without a death. */
let written: number[];
const chalk: ChalkMaker = (count) => {
  written.push(count);
  return document.createElement("canvas");
};
let whereabouts: Whereabouts;
/** Whether the player asked to be spared what moves. */
let still: boolean;
/** How the camp makes up for a frame that came late. */
let pace: FramePace;
let moments: CampMoment[];
/** The part of the view that nothing is laid over. */
let room: Room;

const read = (url: string) => {
  reads.push(url);
  if (url === missing) return Promise.reject(new Error("no such model"));
  if (url === "/gate.glb") return gate.then(() => tinyPart(1));
  if (url === CAMP_CLIPS) return Promise.resolve(tinyClips(CLIPS));
  return Promise.resolve(url === "/figure.glb" ? tinyFigure() : tinyPart(1));
};

/** In milliseconds. */
const FRAME_TIME = 100;
/** Frames enough to walk up to the board and have its sheets swapped, or to walk back from it. */
const WALK = 15;
/** Frames enough for anybody to get to their feet and walk to any place in the camp. */
const GOES = 400;
/** Frames enough to carry somebody from the gate of Hell to their grave and fill it, and how long one of them is here, in milliseconds. */
const FUNERAL = { frames: 700, each: 200 } as const;
/** Faster than anybody walks, in metres a second. */
const FASTEST = 2.5;
const makeScene = (look: CampLook = LOOK) => roadCampScene({ seenIn: pageView, drawOn: babylonCamps({ makeEngine: () => stage.engine, models: { read }, drawn: art.camp }), still: () => still, pace: (apart) => pace(apart), chalk })({ look, pictures: PICTURES }, (target) => picks.push(target), sheets, whereabouts, (moment) => moments.push(moment), () => room);

const draw = (frames = FRAMES) => stage.draw(frames, FRAME_TIME);
const drawn = () => stage.scene;
const camera = () => drawn().activeCamera as TargetCamera;
/** The camp as it is on the page. */
const page = () => elementOf(scene.piece);
const at = (selector: string) => {
  const found = page().querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
};
/** How many of a kind of mesh the graphics card draws, all their copies counted. */
const copiesOf = (named: (mesh: AbstractMesh) => boolean) => drawn().meshes.filter(named).reduce((sum, mesh) => sum + (mesh as Mesh).thinInstanceCount, 0);
/** Where each copy of a kind of mesh is now. */
const places = (named: (mesh: AbstractMesh) => boolean) => (drawn().meshes.filter(named) as Mesh[]).flatMap((mesh) => copiesNow(mesh).map((matrix) => matrix.multiply(mesh.computeWorldMatrix(true)).getTranslation()));
/** Read off what is handed to the graphics card, as Babylon's own list of copies stays as it was when first asked for. */
const copiesNow = (mesh: Mesh) => Array.from({ length: mesh.thinInstanceCount }, (_, copy) => Matrix.FromArray(mesh._thinInstanceDataStorage.matrixData as Float32Array, copy * 16));
/** Where each thing there is only one of stands, by its name. */
const placed = (named: RegExp) => drawn().transformNodes.filter((node) => named.test(node.name)).map((node) => node.getAbsolutePosition());
/** How many things are held; the cemetery's fence stands in many places too. */
const held = () => copiesOf(({ name }) => !name.startsWith("cemetery") && (name.includes("held") || name.endsWith("blade")));
const bodies = () => copiesOf((mesh) => mesh.name.endsWith("body"));
/** How many rings lie on the ground: each a mesh of its own in ordinary 3D, copies of one in pixel art. */
const rings = () => drawn().meshes.filter((mesh) => mesh.name.startsWith("camp ring ") && mesh.isEnabled()).length + copiesOf((mesh) => mesh.name === "rings");
/** What the only ring is drawn with. */
const ringMesh = (): Mesh => {
  const [mesh] = drawn().meshes.filter(({ name }) => name === "camp ring picked" || name === "rings") as Mesh[];
  if (!mesh) throw new Error("No ring");
  return mesh;
};
/** Where the only ring lies. */
const ringAt = (): Vector3 => {
  const mesh = ringMesh();
  // Babylon keeps copies' matrices as first read, so where the first copy is now is read off its buffer.
  const { matrixData } = mesh._thinInstanceDataStorage;
  return mesh.thinInstanceCount > 0 && matrixData ? Matrix.FromArray(matrixData).getTranslation() : mesh.position.clone();
};
/** The colour of the only ring. */
const ringColour = (): readonly number[] => {
  const mesh = ringMesh();
  const [ofCopies] = Object.values(mesh._userThinInstanceBuffersStorage?.data ?? {});
  return ofCopies ? [...ofCopies.slice(0, 3)] : (mesh.material as StandardMaterial).emissiveColor.asArray();
};
/** How high the road's cobbles lie, at their corner nearest to a place. */
const roadHeightNear = ({ x, z }: Vector3): number => {
  const corners = drawn().getMeshByName("camp road")?.getVerticesData("position") ?? [];
  const places = Array.from({ length: corners.length / 3 }, (_, index) => Vector3.FromArray(corners, index * 3));
  return places.reduce((nearest, corner) => (Math.hypot(corner.x - x, corner.z - z) < Math.hypot(nearest.x - x, nearest.z - z) ? corner : nearest)).y;
};
/** How many beds are put out. */
const beds = () => drawn().transformNodes.filter((node) => node.name.startsWith("bed ") && !node.isDisposed()).length;
/** What is lit up now, by what covers it. */
const lit = () => [...page().querySelectorAll<HTMLElement>(".covering:is(.pointed, .selected, .all-lit *)")].map((covering) => covering.dataset["covers"]);
/** A name hangs higher than the thing it is of, so beside the middle of the picture it is seen up to this much further out than that, in pixels. */
const LEANS = 5;
/** Where something laid over the picture is, in pixels: what covers a thing spans, and the spot a name hangs over. */
const spotOf = ({ style }: HTMLElement) => {
  const [x = Number.NaN, y = Number.NaN] = [...style.transform.matchAll(/(-?[\d.]+)px/g)].map(([, pixels]) => Number(pixels));
  return { x, y, right: x + Number.parseFloat(style.width), foot: y + Number.parseFloat(style.height) };
};
/** How high in the page each button over the picture lies that is seen now. */
const layersOfButtons = () => [...page().querySelectorAll<HTMLElement>("button")].filter(({ style }) => style.display !== "none").map(({ style }) => Number(style.zIndex));
const key = (type: "keydown" | "keyup", code: string) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
/** The mouse does something to the picture itself, so far from its left. */
const pointer = (type: string, x: number) => at("canvas").dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: 700 }), { pointerId: 1, isPrimary: true }));
/** A click beside everything that can be picked. */
const clickBeside = () => {
  for (const type of ["pointerdown", "pointerup", "click"]) pointer(type, 600);
};
/** Where a fighter's button stands in the window. */
const buttonOf = (id: string) => at(`[data-fighter="${id}"]`).style.transform;

beforeEach(() => {
  picks = [];
  reads = [];
  missing = null;
  gate = Promise.resolve();
  asked = [];
  written = [];
  drawSheets = SHEETS;
  stage = new NullStage(SIZE.width, SIZE.height);
  whereabouts = new Whereabouts();
  still = false;
  pace = neverJumps;
  moments = [];
  room = { left: 0, top: 0, wide: SIZE.width, high: SIZE.height };
  scene = makeScene();
  document.body.append(page());
});

afterEach(async () => {
  scene.dispose();
  await stage.leave();
});

describe.each([["ordinary 3D", smoothArt], ["pixel art", pixelArt(3)]])("the camp in %s", (_, drawnIn) => {
  beforeAll(() => {
    art = drawnIn;
  });

  it("puts down the gate, the bridge, each building at its level and what stands where the band gathers", async () => {
    scene.show(CAMP);
    expect(page().dataset["state"]).toBe("loading");
    await draw();
    expect(page().dataset["state"]).toBe("ready");
    for (const model of ["/gate.glb", "/bridge.glb", "/smithy-1.glb", "/healer-1.glb", "/empty.glb", "/props/board.glb", "/camp/table.glb", "/props/rock.glb", "/bed.glb"]) expect(reads).toContain(model);
    // Raising a building changes only that building.
    reads = [];
    scene.show({ ...CAMP, buildings: [building("smithy", 2), building("healer", 1), building("shrine", 1, { status: "building" })] });
    await draw(2);
    expect(reads).toEqual(["/smithy-2.glb", "/site.glb"]);
  });

  it("draws everybody in the band and the villagers, with what they hold unless their hands are busy", async () => {
    scene.show({ ...CAMP, buildings: [] });
    await draw();
    // The three who are always about, too.
    expect(bodies()).toBe(3 + 3);
    // The leader stands idle, pan in hand, as do the priest and the undertaker; one lies in bed, one looks after them, and the porter's arms are folded.
    expect(held()).toBe(3);
    scene.show({ ...CAMP, buildings: [], band: [...CAMP.band, fighter("d"), fighter("g", { recruitId: "ghost" })] });
    await draw();
    expect(bodies()).toBe(4 + 3);
    // Somebody with no figure can still be picked.
    expect(at('[data-fighter="g"]')).toBeTruthy();
  });

  it("stands everybody on top of the road, not in it", async () => {
    scene.show({ ...CAMP, band: [fighter("a", { leader: true })] });
    await draw();
    const [leader] = places((mesh) => mesh.name.endsWith("body")).toSorted((one, other) => Math.abs(one.x) - Math.abs(other.x));
    expect(leader!.y).toBeCloseTo(roadHeightNear(leader!), 2);
  });

  it("has those whose bodies have no moves for the camp stand about, whatever the others do", async () => {
    vi.spyOn(LOOK, "figureOf").mockReturnValue({ ...WOMAN, campClips: null });
    scene.show({ ...CAMP, buildings: [] });
    await draw();
    expect(bodies()).toBe(3 + 3);
    expect(reads).not.toContain(CAMP_CLIPS);
    expect(held()).toBe(3 + 3);
  });

  it("reports what is clicked, and rings what is picked, not what is only pointed at", async () => {
    scene.show(CAMP);
    await draw(1);
    at('[data-plot="smithy"]').click();
    at('[data-fighter="c"]').click();
    at('[data-villager="smith"]').click();
    at(".camp-hire").click();
    at('[data-focus="board"]').click();
    expect(picks).toEqual([{ kind: "building", id: "smithy" }, { kind: "fighter", id: "c" }, { kind: "villager", id: "smith" }, { kind: "hire" }, { kind: "missions" }]);
    expect(rings()).toBe(0);
    scene.show({ ...CAMP, selected: { kind: "fighter", id: "c" } });
    expect(at('[data-fighter="c"]').getAttribute("aria-pressed")).toBe("true");
    expect(rings()).toBe(1);
    expect(ringAt().y).toBeGreaterThan(roadHeightNear(ringAt()));
    at('[data-plot="smithy"]').dispatchEvent(new Event("pointerenter"));
    expect(rings()).toBe(1);
  });

  it("lights up whatever the pointer is on, whether on its button or on the thing itself, and nothing else", async () => {
    scene.show({ ...CAMP, dead: [fighter("x"), fighter("y")] });
    await draw();
    const things = [["building smithy", '[data-plot="smithy"]'], ["fighter a", '[data-fighter="a"]'], ["villager porter", '[data-villager="porter"]'], ["grave x", '[data-grave="x"]'], ["missions", '[data-focus="board"]']] as const;
    for (const [thing, button] of things) {
      for (const pointedAt of [button, `[data-covers="${thing}"]`]) {
        at(pointedAt).dispatchEvent(new Event("pointerenter"));
        expect(lit()).toEqual([thing]);
        expect(at(button).classList).toContain("pointed");
        at(pointedAt).dispatchEvent(new Event("pointerleave"));
        expect(lit()).toEqual([]);
      }
    }
    expect(rings()).toBe(0);
    scene.show({ ...CAMP, selected: { kind: "fighter", id: "c" } });
    expect(lit()).toEqual(["fighter c"]);
  });

  it("leads on to hell by its gate, whose face alone lights up, where there is a hell to go to", async () => {
    scene.show(CAMP);
    await draw();
    expect(page().querySelector('[data-focus="hell"]')).toBeNull();
    scene.show({ ...CAMP, gate: { name: "The gate", leadsTo: "Out" } });
    await draw();
    at('[data-focus="hell"]').dispatchEvent(new Event("pointerenter"));
    expect(lit()).toEqual(["hell"]);
    const face = spotOf(at('[data-covers="hell"]'));
    expect(face.right - face.x).toBeGreaterThan(0);
    expect(face.foot - face.y).toBeGreaterThan(0);
    at('[data-covers="hell"]').click();
    expect(picks).toEqual([{ kind: "hell" }]);
  });

  it("has a notice hang at the gate only while there is one, which lights up under the pointer and is picked by a click", async () => {
    scene.show(CAMP);
    await draw();
    expect(reads).not.toContain("/props/notice.glb");
    scene.show({ ...CAMP, notices: [{ id: "tolls", heading: "Tolls" }] });
    await draw(2);
    expect(reads).toContain("/props/notice.glb");
    at('[data-covers="notice tolls"]').dispatchEvent(new Event("pointerenter"));
    expect(lit()).toEqual(["notice tolls"]);
    at('[data-covers="notice tolls"]').click();
    expect(picks).toEqual([{ kind: "notice", id: "tolls" }]);
    scene.show(CAMP);
    await draw(2);
    expect(page().querySelector('[data-covers="notice tolls"]')).toBeNull();
  });

  it("lights up everything that can be picked for as long as left Alt is held, with no ring, and then what the pointer is on alone", async () => {
    scene.show({ ...CAMP, dead: [fighter("x")] });
    await draw();
    at('[data-fighter="a"]').dispatchEvent(new Event("pointerenter"));
    key("keydown", "AltLeft");
    await draw(1);
    expect(lit()).toEqual(expect.arrayContaining(["building smithy", "building healer", "fighter a", "fighter b", "villager porter", "grave x", "missions", "hire"]));
    expect(lit()).toHaveLength(page().querySelectorAll(".covering").length);
    expect(rings()).toBe(0);
    key("keyup", "AltLeft");
    await draw(1);
    expect(lit()).toEqual(["fighter a"]);
  });

  it("isn't still all lit up when the player comes back who left it so", async () => {
    scene.show(CAMP);
    key("keydown", "AltLeft");
    await draw();
    scene.setShown(false);
    scene.setShown(true);
    await draw(1);
    expect(lit()).toEqual([]);
  });

  it("tells the villagers from the band: by their trade under their name, and a colour of their own on both and on their ring", async () => {
    scene.show({ ...CAMP, selected: { kind: "fighter", id: "c" } });
    await draw();
    const ofTheBand = ringColour();
    const name = (button: string) => at(`${button} .plate`);
    expect(name('[data-villager="smith"]').querySelector(".plate-trade")?.textContent).toBe("smith");
    expect(name('[data-fighter="c"]').querySelector(".plate-trade")).toBeNull();
    const coloured = [...page().querySelectorAll(".villager")];
    const villagers = [...page().querySelectorAll('[data-villager], [data-covers^="villager "]')];
    expect(villagers.length).toBeGreaterThan(0);
    expect(new Set(coloured)).toEqual(new Set(villagers));
    scene.show({ ...CAMP, selected: { kind: "villager", id: "smith" } });
    expect(rings()).toBe(1);
    expect(ringColour()).not.toEqual(ofTheBand);
    scene.show({ ...CAMP, selected: { kind: "building", id: "smithy" } });
    expect(ringColour()).toEqual(ofTheBand);
  });

  it("has on a grave, for whoever points at it, the name and what is written there, if anything, as it is by now", () => {
    const written = () => at('[data-grave="x"]').textContent;
    scene.show({ ...CAMP, dead: [fighter("x")] });
    expect(written()).toBe("Fighter x");
    scene.show({ ...CAMP, dead: [fighter("x", { epitaph: "Was winning." })] });
    expect(written()).toContain("Was winning.");
    expect(at('[data-grave="x"]').ariaLabel).toContain("Was winning.");
    scene.show({ ...CAMP, dead: [fighter("x")] });
    expect(written()).toBe("Fighter x");
  });

  it("covers everybody, every grave and the board where they are seen, under every button", async () => {
    scene.show({ ...CAMP, dead: [fighter("x"), fighter("y")] });
    await draw();
    const covered = (thing: string) => spotOf(at(`[data-covers="${thing}"]`));
    const expectCovered = (thing: string, button: string) => {
      const [{ x, y, right, foot }, over] = [covered(thing), spotOf(at(button))];
      expect(over.x, thing).toBeGreaterThan(x - LEANS);
      expect(over.x, thing).toBeLessThan(right + LEANS);
      expect(foot, thing).toBeGreaterThan(y);
      expect(Number(at(`[data-covers="${thing}"]`).style.zIndex), thing).toBeLessThan(Math.min(...layersOfButtons()));
    };
    expectCovered("missions", '[data-focus="board"]');
    for (const id of ["a", "b", "c"]) expectCovered(`fighter ${id}`, `[data-fighter="${id}"]`);
    expectCovered("villager porter", '[data-villager="porter"]');
    // Somebody in bed is longer than they are tall, somebody on their feet is not.
    const shape = ({ x, y, right, foot }: ReturnType<typeof spotOf>) => (right - x) / (foot - y);
    expect(shape(covered("fighter b"))).toBeGreaterThan(shape(covered("fighter a")));
    at('.camp-way[aria-label="Go to the cemetery"]').click();
    await draw(40);
    for (const id of ["x", "y"]) expectCovered(`grave ${id}`, `[data-grave="${id}"]`);
    expect(covered("grave x")).not.toEqual(covered("grave y"));
  });

  it("reports a click beside everything that can be picked, but not the end of a drag there", async () => {
    scene.show(CAMP);
    await draw(1);
    pointer("pointerdown", 600);
    pointer("pointermove", 400);
    pointer("pointerup", 400);
    pointer("click", 400);
    expect(picks).toEqual([]);
    clickBeside();
    expect(picks).toEqual([null]);
  });

  describe("a building", () => {
    const covering = (id: string) => at(`[data-covers="building ${id}"]`);

    it("can be clicked and pointed at anywhere, not on its name alone", async () => {
      scene.show(CAMP);
      await draw();
      covering("smithy").click();
      expect(picks).toEqual([{ kind: "building", id: "smithy" }]);
      covering("smithy").dispatchEvent(new Event("pointerenter"));
      expect(at('[data-plot="smithy"]').classList.contains("pointed")).toBe(true);
      expect(at('[data-plot="healer"]').classList.contains("pointed")).toBe(false);
      expect(covering("smithy").classList.contains("pointed")).toBe(true);
      covering("smithy").dispatchEvent(new Event("pointerleave"));
      expect(at('[data-plot="smithy"]').classList.contains("pointed")).toBe(false);
    });

    it("is covered in its own outline, right under its name and under every button", async () => {
      scene.show(CAMP);
      await draw();
      const [name, body] = [spotOf(at('[data-plot="smithy"]')), spotOf(covering("smithy"))];
      expect(name.x).toBeGreaterThan(body.x);
      expect(name.x).toBeLessThan(body.right);
      expect(name.y).toBeLessThan(body.y);
      expect(body.foot).toBeGreaterThan(body.y);
      expect(covering("smithy").style.getPropertyValue("--outline")).toMatch(/^polygon\(/);
      expect(Math.max(...["smithy", "healer"].map((id) => Number(covering(id).style.zIndex)))).toBeLessThan(Math.min(...layersOfButtons()));
    });

    it("stays covered as the viewer walks up to it, until it is behind them", async () => {
      scene.show(CAMP);
      await draw();
      const far = spotOf(covering("healer"));
      covering("healer").dispatchEvent(new Event("pointerenter"));
      at("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: -300, clientX: (far.x + far.right) / 2, clientY: (far.y + far.foot) / 2, bubbles: true, cancelable: true }));
      await draw();
      const near = spotOf(covering("healer"));
      expect(near.right - near.x).toBeGreaterThan(far.right - far.x);
      expect(covering("healer").style.display).toBe("");
      document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyW", bubbles: true }));
      await draw(40);
      document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyW", bubbles: true }));
      expect(covering("healer").style.display).toBe("none");
    });

    it("is walked up to by whoever picks it, right between its card and the picture's edge, and neither lights up nor has a ring there", async () => {
      scene.show(CAMP);
      await draw();
      const [before, far] = [camera().position.clone(), spotOf(covering("smithy"))];
      room = { left: 0, top: 0, wide: SIZE.width / 2, high: SIZE.height };
      covering("smithy").click();
      scene.show({ ...CAMP, selected: { kind: "building", id: "smithy" } });
      await draw(WALK * 3);
      const near = spotOf(covering("smithy"));
      expect(near.right - near.x).toBeGreaterThan(1.5 * (far.right - far.x));
      expect(near.x).toBeGreaterThan(0);
      expect(near.right).toBeLessThan(SIZE.width / 2);
      expect(covering("smithy").classList).toContain("unlit");
      expect(rings()).toBe(0);
      expect(covering("healer").classList).not.toContain("unlit");
      scene.show(CAMP);
      await draw(WALK * 3);
      expect(Vector3.Distance(camera().position, before)).toBeLessThan(0.1);
      expect(covering("smithy").classList).not.toContain("unlit");
    });

    it("is covered no more once it is gone", async () => {
      scene.show(CAMP);
      await draw();
      expect(covering("smithy")).toBeTruthy();
      scene.show({ ...CAMP, buildings: CAMP.buildings.filter(({ id }) => id !== "smithy") });
      expect(page().querySelector('[data-covers="building smithy"]')).toBeNull();
      expect(page().querySelector('[data-covers="building healer"]')).not.toBeNull();
    });
  });

  describe("a building that changes", () => {
    const raised = (more: Partial<CampSceneModel["buildings"][number]> = {}): CampSceneModel => ({ ...CAMP, buildings: [building("smithy", 2, more), building("healer", 1), building("shrine", 0)] });
    /** Frames enough for any building to go up. */
    const RAISING = 110;

    it("goes up before the player's eyes, says so, and is then heard to stand", async () => {
      scene.show(CAMP);
      await draw();
      moments = [];
      scene.show(raised());
      await draw(4);
      expect(page().dataset["state"]).toBe("building");
      await draw(RAISING);
      expect(page().dataset["state"]).toBe("ready");
      expect([moments[0], moments.at(-1)]).toEqual([{ type: "workBegins" }, { type: "buildingRaised" }]);
      expect(moments).toContainEqual({ type: "pieceStrikes", way: "rise", direction: "up" });
    });

    it("comes down again when it is lost, and nothing is heard to stand", async () => {
      scene.show(raised());
      await draw();
      expect(moments).toEqual([{ type: "opened" }]);
      scene.show(CAMP);
      await draw(RAISING);
      expect(page().dataset["state"]).toBe("ready");
      expect(moments).toContainEqual({ type: "pieceStrikes", way: "rise", direction: "down" });
      expect(moments).not.toContainEqual({ type: "buildingRaised" });
    });

    it("is watched from near, clear of what is laid over the picture, and the viewer goes back once it stands", async () => {
      scene.show(CAMP);
      await draw();
      const before = camera().position.clone();
      room = { left: 0, top: 0, wide: SIZE.width / 2, high: SIZE.height };
      scene.show(raised());
      await draw(RAISING / 3);
      expect(camera().position.z).toBeGreaterThan(before.z + 5);
      const across = Number(/-?[\d.]+(?=px)/.exec(at('[data-plot="smithy"]').style.transform)?.[0]);
      expect(Math.abs(across - SIZE.width / 4)).toBeLessThan(SIZE.width / 10);
      expect(at('[data-covers="building smithy"]').classList).toContain("unlit");
      await draw(RAISING);
      expect(Vector3.Distance(camera().position, before)).toBeLessThan(0.1);
      expect(camera().rotation.y).toBeCloseTo(0, 2);
      expect(at('[data-covers="building smithy"]').classList).not.toContain("unlit");
    });

    it("leaves the viewer alone who went elsewhere meanwhile", async () => {
      scene.show(CAMP);
      await draw();
      scene.show(raised());
      await draw(RAISING / 3);
      at('.camp-way[aria-label="Go to the cemetery"]').click();
      await draw(2 * WALK);
      const chosen = camera().position.clone();
      await draw(RAISING);
      expect(Vector3.Distance(camera().position, chosen)).toBeLessThan(0.1);
      expect(camera().position.x).toBeLessThan(-5);
    });

    it("has nobody go to work at what isn't there yet", async () => {
      const smithAt = () => {
        const { x, z } = whereabouts.band.fighters.find(({ id }) => id === "smith") ?? {};
        return `${x}, ${z}`;
      };
      // Enough of them that one may go to work at the smithy, whose anvil stands elsewhere at each level.
      const whoWorks = { ...CAMP, band: [...CAMP.band, ...["d", "e", "f", "g", "h", "i"].map((id) => fighter(id)), fighter("smith", { recruitId: "brute" })] };
      scene.show(whoWorks);
      await draw();
      const before = smithAt();
      scene.show({ ...raised(), band: whoWorks.band });
      await draw(4);
      expect(smithAt()).toBe(before);
      await draw(RAISING);
      expect(smithAt()).not.toBe(before);
    });

    it("is there at once for a player who asked to be spared what moves", async () => {
      still = true;
      scene.show(CAMP);
      await draw();
      scene.show(raised());
      await draw(4);
      expect(page().dataset["state"]).toBe("ready");
      expect(moments).toEqual([{ type: "opened" }]);
    });
  });

  describe("the band the player comes back with from a battle", () => {
    const FELL = { ...CAMP, band: [...CAMP.band, fighter("d"), fighter("e")], dead: [fighter("x", { advances: 4 })], lastBattle: { id: "b1", team: ["a", "b", "c", "d", "x"], relic: null, haul: null } };
    const UNHURT = { ...FELL, band: FELL.band.filter(({ recovering }) => !recovering), dead: [] };
    /** Where each of the band belongs, once a camp nobody comes home to shows them. */
    const placesOf = (ids: readonly string[]) => ids.map((id) => whereabouts.band.fighters.find((fighter) => fighter.id === id)!).map(({ x, z }) => new Vector3(x, 0, z));
    const isAt = (place: Vector3) => places((mesh) => mesh.name.endsWith("body")).some(({ x, z }) => Math.hypot(x - place.x, z - place.z) < 0.2);
    const stones = () => copiesOf(({ name }) => name.startsWith("cemetery stone "));

    beforeEach(() => {
      whereabouts.seen.band = NOTHING_SEEN;
    });

    it("walks home from the gate of Hell, all who went, while whoever stayed is in their place", async () => {
      scene.show(UNHURT);
      await draw();
      expect(page().dataset["state"]).toBe("ready");
      const [leader, stayed] = placesOf(["a", "e"]) as [Vector3, Vector3];
      expect([isAt(leader), isAt(stayed)]).toEqual([false, true]);
      await draw(60);
      const road = places((mesh) => mesh.name.endsWith("body")).filter(({ z }) => z > 60);
      expect(road).toHaveLength(3);
      await draw(GOES * 2);
      for (const place of placesOf(["a", "c", "d", "e"])) expect(isAt(place)).toBe(true);
    });

    it("sets off only once the player sees the camp, however long that takes to load", async () => {
      let come = () => undefined as void;
      gate = new Promise((resolve) => {
        come = resolve;
      });
      const away = () => places((mesh) => mesh.name.endsWith("body")).filter(({ z }) => z > 60).length;
      scene.show(UNHURT);
      await draw(FRAMES * 4);
      expect([page().dataset["state"], away()]).toEqual(["loading", 0]);
      come();
      await draw(3);
      expect([page().dataset["state"], away()]).toEqual(["ready", 0]);
      expect(isAt(placesOf(["a"])[0]!)).toBe(false);
      await draw(60);
      expect(away()).toBe(3);
    });

    it("doesn't come home again from a battle the player has seen it home from", async () => {
      whereabouts.seen.band = { ...NOTHING_SEEN, battles: new Set(["b1"]) };
      scene.show(UNHURT);
      await draw();
      for (const place of placesOf(["a", "c", "d", "e"])) expect(isAt(place)).toBe(true);
    });

    it("has its fallen brought home while the player looks at the camp, waited for by nobody", async () => {
      // Everybody went: two carry the one who is hurt and two the dead, right from the gate.
      const all = { ...FELL, lastBattle: { ...FELL.lastBattle, team: [...FELL.lastBattle.team, "e"] } };
      scene.show(all);
      await draw();
      expect(page().dataset["state"]).toBe("ready");
      await draw(200);
      const [hurt, dead] = [buttonOf("b"), at('[data-body="x"]').style.transform];
      await draw(5);
      expect(buttonOf("b")).not.toBe(hurt);
      expect(at('[data-body="x"]').style.transform).not.toBe(dead);
      expect(beds()).toBe(0);
      at('[data-body="x"]').click();
      expect(picks).toEqual([{ kind: "fighter", id: "x" }]);
      const before = camera().position.clone();
      scene.show({ ...all, selected: { kind: "fighter", id: "x" } });
      await draw(3);
      expect(Vector3.Distance(camera().position, before)).toBeLessThan(0.01);
      await expect.poll(async () => {
        await stage.draw(FUNERAL.frames / 7, FUNERAL.each);
        return page().querySelector("[data-body]");
      }, { interval: 1 }).toBeNull();
      const lies = buttonOf("b");
      await draw(20);
      expect(buttonOf("b")).toBe(lies);
    });

    it("has a new grave light up from when it is dug until its owner lies there, and the body on its way as well, each when it is pointed at", async () => {
      const all = { ...FELL, lastBattle: { ...FELL.lastBattle, team: [...FELL.lastBattle.team, "e"] } };
      scene.show(all);
      await draw(200);
      const placeOfGrave = at('[data-grave="x"]').style.transform;
      let carried = 0;
      const isCarried = () => page().querySelector("[data-body]") !== null;
      for (let look = 0; look < 50 && isCarried(); look += 1) {
        await stage.draw(FUNERAL.frames / 14, FUNERAL.each);
        const lit = ["grave x", "body x"].filter((name) => {
          const covering = page().querySelector<HTMLElement>(`[data-covers="${name}"]`);
          covering?.dispatchEvent(new Event("pointerenter"));
          const isLit = covering !== null && covering.style.display === "" && covering.classList.contains("pointed");
          covering?.dispatchEvent(new Event("pointerleave"));
          return isLit;
        });
        expect(lit[0]).toBe("grave x");
        if (lit.length === 2) carried += 1;
        expect(at('[data-grave="x"]').style.transform).toBe(placeOfGrave);
      }
      expect(carried).toBeGreaterThan(1);
      expect(isCarried()).toBe(false);
    });

    it("has a grave dug for each who fell, and nothing put up on any before they lie there", async () => {
      scene.show({ ...FELL, band: [...UNHURT.band, fighter("f")], dead: ["x", "y", "z"].map((id) => fighter(id, { advances: 4 })), lastBattle: { id: "b1", team: ["a", "x", "y", "z"], relic: null, haul: null } });
      await draw(20);
      const across = (graves: readonly { readonly x: number }[]) => graves.map(({ x }) => x).toSorted((one, other) => one - other);
      expect(across(placed(/^grave \d+ pit$/))).toEqual(across([0, 1, 2].map(graveOf)).map((x) => expect.closeTo(x)));
      expect(copiesOf(({ name }) => name.startsWith("cemetery stone "))).toBe(0);
    });

    it("is brought to the grave the viewer is taken to when the fighter they picked is given death in the camp, and the viewer stays there", async () => {
      const picked = { kind: "fighter", id: "e" } as const;
      const band = [...FELL.band];
      scene.show({ ...FELL, dead: [], band, selected: picked });
      await draw();
      scene.show({ ...FELL, dead: [fighter("e")], band: band.filter(({ id }) => id !== "e"), selected: picked });
      await draw(60);
      expect(camera().position.x).toBeLessThan(-20);
      // The hole dug for them can be pointed at before they lie in it.
      expect(at('[data-covers="grave e"]').style.display).toBe("");
      const { x, right } = spotOf(at('[data-covers="grave e"]'));
      expect(right - x).toBeGreaterThan(0);
      await stage.draw(FUNERAL.frames / 2, FUNERAL.each);
      expect(camera().position.x).toBeLessThan(-20);
    });

    it("is home at once, all of them, for a player who asked to be spared what moves", async () => {
      still = true;
      scene.show(FELL);
      await draw();
      for (const place of placesOf(["a", "c", "d", "e"])) expect(isAt(place)).toBe(true);
      const [hurt, dead] = [buttonOf("b"), at('[data-grave="x"]').style.transform];
      await draw(30);
      expect([buttonOf("b"), at('[data-grave="x"]').style.transform, stones()]).toEqual([hurt, dead, 1]);
    });

    it("doesn't come home a second time when the camp is drawn anew", async () => {
      scene.show(FELL);
      await draw();
      scene.dispose();
      await stage.leave();
      stage = new NullStage(SIZE.width, SIZE.height);
      scene = makeScene();
      document.body.append(page());
      scene.show(FELL);
      await draw();
      for (const place of placesOf(["a", "c", "d", "e"])) expect(isAt(place)).toBe(true);
      const hurt = buttonOf("b");
      await draw(30);
      expect(buttonOf("b")).toBe(hurt);
    });
  });

  describe("the band as somebody waits for it at the gate of Hell", () => {
    const line = (lootId: string, more: Partial<LootLineModel>): LootLineModel => ({ lootId, isCoin: false, pieces: 1, by: null, inBothArms: false, isPay: false, isTakenHome: false, takenTo: null, name: lootId, detail: "", funds: 40, amount: "+40", ...more });
    const CLIENT: ClientModel = { villagerId: "porter", name: "Old porter", trade: "Porter", waits: "Waits for the strongbox", verdict: "Pays 60 gold", isServed: true, takes: { propId: "strongbox", broughtBy: "c" } };
    const PAY = line("gold", { isCoin: true, isPay: true, pieces: 60, funds: 60 });
    const UNHURT = [fighter("a", { leader: true }), fighter("c"), fighter("d")];
    const met = (haul: Partial<HaulModel>): CampSceneModel => ({ ...CAMP, band: UNHURT, lastBattle: { id: "b1", team: ["a", "c", "d"], relic: null, haul: { loot: [], client: null, currency: "gold", ...haul } } });
    /** Whoever looks from further up the road than this, in metres, has been taken to the gate. */
    const isAtTheGate = () => camera().position.z > 35;
    const client = () => page().querySelector<HTMLElement>('[data-testid="client"]');
    const until = async (isSo: () => boolean) => {
      for (let look = 0; look < 80 && !isSo(); look += 1) await draw(10);
      expect(isSo()).toBe(true);
    };

    beforeEach(() => {
      whereabouts.seen.band = NOTHING_SEEN;
    });

    it("is seen from near there as the camp opens, until they have been paid, and then the camp as ever", async () => {
      scene.show(met({ client: CLIENT, loot: [PAY] }));
      await draw();
      expect(page().dataset["state"]).toBe("ready");
      expect(isAtTheGate()).toBe(true);
      await until(() => client() !== null);
      expect(client()!.textContent).toContain(CLIENT.waits);
      await until(() => client()!.textContent!.includes(CLIENT.verdict));
      expect(isAtTheGate()).toBe(true);
      await until(() => client() === null);
      await until(() => !isAtTheGate());
      expect(moments.map(({ type }) => type)).toEqual(expect.arrayContaining(["lootBrought", "lootPaid"]));
    });

    it.each([
      ["a click", clickBeside],
      ["a key", () => key("keydown", "Space")],
    ])("is left by %s, and all of it goes on without the player", async (_by, leave) => {
      scene.show(met({ client: CLIENT, loot: [PAY] }));
      await draw();
      expect(isAtTheGate()).toBe(true);
      leave();
      await draw(30);
      expect(isAtTheGate()).toBe(false);
      await until(() => moments.some(({ type }) => type === "lootPaid"));
      expect(isAtTheGate()).toBe(false);
    });

    it("isn't gone to where nobody waits: what they found is taken through the camp as the player does what they like", async () => {
      scene.show(met({ loot: [line("painting", { by: "c", inBothArms: true })] }));
      await draw();
      expect(isAtTheGate()).toBe(false);
    });
  });

  describe("the cemetery", () => {
    const DEAD = [fighter("x", { advances: 4 }), fighter("y", { leader: true }), fighter("z", { advances: 1 })];
    const markers = (kind: string) => places((mesh) => mesh.name.startsWith(`cemetery ${kind} `));
    /** Holes in the ground that somebody may be laid in. */
    const holes = () => placed(/^grave \d+ pit$/);
    const sign = (label: string) => at(`.camp-way[aria-label="${label}"]`);
    const spot = (point: Vector3 | undefined) => ({ x: point?.x.toFixed(3), z: point?.z.toFixed(3) });

    it("has no ground broken before anybody dies", async () => {
      scene.show(CAMP);
      await draw(2);
      expect(holes()).toHaveLength(0);
      expect(page().querySelector("[data-grave]")).toBeNull();
      for (const model of ["/stone.glb", LOOK.cemetery.pit]) expect(reads).not.toContain(model);
    });

    it("has a grave for each of the dead, marked by who they were, and says who lies in the one clicked", async () => {
      scene.show({ ...CAMP, dead: DEAD });
      await draw(2);
      expect(page().querySelectorAll("[data-grave]")).toHaveLength(3);
      for (const marker of ["stone", "tomb", "board"]) expect(markers(marker)).toHaveLength(1);
      expect(at('[data-grave="y"]').getAttribute("aria-label")).toContain("Fighter y");
      at('[data-grave="y"]').click();
      expect(picks).toEqual([{ kind: "fighter", id: "y" }]);
      scene.show({ ...CAMP, dead: DEAD, selected: { kind: "fighter", id: "y" } });
      expect(rings()).toBe(1);
      expect(spot(ringAt())).toEqual(spot(markers("tomb")[0]));
    });

    it("leaves everybody lying where they are as more die, with no hole left open, and has no grave for one brought back", async () => {
      scene.show({ ...CAMP, dead: DEAD });
      await draw(2);
      const before = [...markers("stone"), ...markers("tomb"), ...markers("board")];
      still = true;
      scene.show({ ...CAMP, dead: [...DEAD, fighter("w", { advances: 9 })] });
      await draw(2);
      const after = [...markers("stone"), ...markers("tomb"), ...markers("board")].map(spot);
      expect(after).toEqual(expect.arrayContaining(before.map(spot)));
      expect([after.length, holes().length]).toEqual([4, 0]);
      scene.show({ ...CAMP, dead: DEAD.slice(0, 2) });
      await draw(2);
      expect(markers("board")).toHaveLength(0);
      expect(page().querySelector('[data-grave="z"]')).toBeNull();
    });

    it("is where the viewer is taken when the fighter they picked dies, and left again when that one is brought back", async () => {
      const picked = { kind: "fighter", id: "c" } as const;
      scene.show({ ...CAMP, selected: picked });
      await draw();
      scene.show({ ...CAMP, band: CAMP.band.slice(0, 2), dead: [fighter("c")], selected: picked });
      await draw(60);
      expect(camera().position.x).toBeCloseTo(graveOf(0).x, 0);
      expect(at('[data-grave="c"]').getAttribute("aria-pressed")).toBe("true");
      scene.show({ ...CAMP, selected: picked });
      await draw(40);
      expect(camera().position.x).toBeGreaterThan(-12);
    });

    it("is gone to by its sign, and left by the camp's", async () => {
      scene.show({ ...CAMP, dead: DEAD });
      await draw();
      const start = camera().position.clone();
      expect(sign("Go to the cemetery").style.display).toBe("");
      expect(sign("Back to the camp").style.display).toBe("none");
      sign("Go to the cemetery").click();
      await draw(40);
      expect(camera().position.x).toBeLessThan(-20);
      expect(camera().position.y).toBeGreaterThan(start.y);
      expect(sign("Go to the cemetery").style.display).toBe("none");
      expect(sign("Back to the camp").style.display).toBe("");
      expect(picks).toEqual([]);
      sign("Back to the camp").click();
      await draw(40);
      expect(camera().position.subtract(start).length()).toBeLessThan(0.1);
    });

    it("can be walked to sideways, by dragging or with the wheel, but only as far as there are graves", async () => {
      scene.show(CAMP);
      await draw();
      const sideways = (pixels: number) => at("canvas").dispatchEvent(new WheelEvent("wheel", { deltaX: pixels, bubbles: true, cancelable: true }));
      sideways(-20_000);
      await draw(25);
      const few = camera().position.x;
      expect(few).toBeLessThan(-20);
      scene.show({ ...CAMP, dead: Array.from({ length: 30 }, (_, index) => fighter(`dead ${index}`)) });
      sideways(-20_000);
      await draw(25);
      expect(camera().position.x).toBeLessThan(few - 5);
      sideways(40_000);
      await draw(35);
      expect(camera().position.x).toBeGreaterThan(5);
      expect(camera().position.x).toBeLessThanOrEqual(15);
    });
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
    expect(page().querySelector('[data-fighter="c"]')).toBeNull();
    expect(page().querySelector(".camp-hire")).not.toBeNull();
  });

  it("puts out a bed for each of the wounded, and takes it in once whoever lay in it is up and gone", async () => {
    const allHurt = { ...CAMP, band: CAMP.band.map((member) => ({ ...member, recovering: true })) };
    scene.show(allHurt);
    await draw();
    expect(beds()).toBe(3);
    scene.show(CAMP);
    await draw(2);
    expect(beds()).toBe(3);
    await draw(GOES);
    expect(beds()).toBe(2);
    // One bed is always ready.
    scene.show({ ...CAMP, band: CAMP.band.map((member) => ({ ...member, recovering: false })) });
    await draw(GOES);
    expect(beds()).toBe(1);
  });

  it("has whoever is healed walk to their place, their button, light and ring with them", async () => {
    const selected = { kind: "fighter", id: "b" } as const;
    const healed = { ...CAMP, selected, band: CAMP.band.map((member) => ({ ...member, recovering: false })) };
    scene.show({ ...CAMP, selected });
    await draw();
    const [bed, button] = [ringAt(), buttonOf("b")];
    scene.show(healed);
    await draw(2);
    expect(Vector3.Distance(ringAt(), bed)).toBeLessThan(1);
    const seen: Vector3[] = [];
    for (let second = 0; second < GOES * FRAME_TIME / 1000; second += 1) {
      await draw(10);
      seen.push(ringAt());
    }
    const steps = seen.map((place, index) => Vector3.Distance(place, seen[index - 1] ?? bed));
    expect(Math.max(...steps)).toBeLessThan(FASTEST);
    expect(steps.at(-1)).toBe(0);
    expect(Vector3.Distance(bed, ringAt())).toBeGreaterThan(3);
    expect(buttonOf("b")).not.toBe(button);
    expect(lit()).toEqual(["fighter b"]);
    const [there, light] = [spotOf(at('[data-fighter="b"]')), spotOf(at('[data-covers="fighter b"]'))];
    expect(there.x).toBeGreaterThan(light.x - 1);
    expect(there.x).toBeLessThan(light.right + 1);
  });

  it("has them there as soon for a program that sees two frames a second", async () => {
    pace = keepsTime;
    const [selected, halfASecond] = [{ kind: "fighter", id: "b" } as const, 500];
    scene.show({ ...CAMP, selected });
    await draw();
    const bed = ringAt();
    scene.show({ ...CAMP, selected, band: CAMP.band.map((member) => ({ ...member, recovering: false })) });
    await stage.draw((GOES * FRAME_TIME) / halfASecond, halfASecond);
    const place = ringAt();
    expect(Vector3.Distance(place, bed)).toBeGreaterThan(3);
    await draw(2);
    expect(Vector3.Distance(ringAt(), place)).toBe(0);
  });

  it.each([
    ["to a player who wants no motion", () => {
      still = true;
    }],
    ["behind the back of a player who is elsewhere", () => scene.setShown(false)],
  ])("has everybody in their new place at once %s", async (_who, now) => {
    const selected = { kind: "fighter", id: "b" } as const;
    scene.show({ ...CAMP, selected });
    await draw();
    const bed = ringAt();
    now();
    scene.show({ ...CAMP, selected, band: CAMP.band.map((member) => ({ ...member, recovering: false })) });
    await draw(1);
    const place = ringAt();
    expect(Vector3.Distance(place, bed)).toBeGreaterThan(3);
    await draw(20);
    expect(Vector3.Distance(ringAt(), place)).toBe(0);
  });

  it("has the undertaker dig a grave as somebody dies, and go to the next place once they are buried, and a keeper come in once their building stands and be gone with it", async () => {
    const selected = { kind: "villager", id: "undertaker" } as const;
    scene.show({ ...CAMP, selected, buildings: [building("smithy", 0)] });
    await draw();
    const before = ringAt();
    expect(page().querySelector('[data-villager="smith"]')).toBeNull();
    scene.show({ ...CAMP, selected, buildings: [building("smithy", 0)], dead: [fighter("x")] });
    await draw(2);
    expect(Vector3.Distance(ringAt(), before)).toBeLessThan(0.5);
    await draw(80);
    expect(Math.hypot(ringAt().x - graveOf(0).x, ringAt().z - graveOf(0).z)).toBeLessThan(1.7);
    expect(Vector3.Distance(ringAt(), before)).toBeGreaterThan(0.5);
    still = true;
    scene.show({ ...CAMP, selected, buildings: [building("smithy", 0)], dead: [fighter("x")] });
    await draw();
    expect(Vector3.Distance(ringAt(), before)).toBeGreaterThan(1);
    scene.show({ ...CAMP, buildings: [building("smithy", 1)] });
    await draw();
    expect(at('[data-villager="smith"]')).toBeTruthy();
    scene.show({ ...CAMP, buildings: [building("smithy", 0)] });
    await draw();
    expect(page().querySelector('[data-villager="smith"]')).toBeNull();
  });

  it("has a villager do what they are asked to, with the player along, but not whoever digs the graves, as those stay", async () => {
    const selected = { kind: "villager", id: "porter" } as const;
    scene.show({ ...CAMP, selected, dead: [fighter("x")] });
    await draw();
    const [before, view] = [ringAt(), camera().position.clone()];
    expect(scene.prompter?.thingsToDo("porter")).toEqual(["fold-arms", "drink"]);
    expect(scene.prompter?.thingsToDo("undertaker")).toEqual([]);
    expect(scene.prompter?.thingsToDo("priest")).toContain("bless");
    expect(scene.prompter?.ask("porter", "drink")).toBe(true);
    await draw(80);
    expect(ringAt()).toMatchObject({ x: expect.closeTo(8, 1), z: expect.closeTo(-5, 1) });
    expect(Vector3.Distance(ringAt(), before)).toBeGreaterThan(2);
    expect(Vector3.Distance(camera().position, view)).toBeGreaterThan(0.5);
  });

  it("has whoever says something say it over their head, clear of their name while that hangs there, until it is said", async () => {
    let isOver = false;
    const words = () => page().querySelector<HTMLElement>('[data-testid="spoken"]');
    scene.show({ ...CAMP, selected: { kind: "villager", id: "porter" } });
    await draw();
    scene.speech?.say([{ by: "porter", words: "Hot today." }], () => (isOver = true));
    await draw(2);
    expect([words()?.dataset["by"], words()?.textContent, words()?.classList.contains("over-name")]).toEqual(["porter", "Hot today.", true]);
    const button = spotOf(at('[data-villager="porter"]'));
    expect(spotOf(words()!).x).toBeCloseTo(button.x, 0);
    expect(spotOf(words()!).y).toBeLessThan(button.y);
    scene.show(CAMP);
    await draw(1);
    expect(words()?.classList.contains("over-name")).toBe(false);
    expect(spotOf(words()!).y).toBeLessThan(button.y);
    expect(isOver).toBe(false);
    await draw(60);
    expect(words()).toBeNull();
    expect(isOver).toBe(true);
  });

  it("offers whoever points at what somebody won't have opened to open it, and once they try shows who protests", async () => {
    scene.dispose();
    await stage.leave();
    stage = new NullStage(SIZE.width, SIZE.height);
    const hermit: Villager = { id: "hermit", name: "Old hermit", trade: "Tenant", sayings: ["Hands off!"], lendsAHand: false, components: { staysIn: { within: 1 } } };
    const shut = { model: "camp/cage", x: 5, z: 1, turn: 0, components: { opens: { offer: "Open" } } };
    scene = makeScene({ ...LOOK, villager: (id) => (id === "hermit" ? hermit : LOOK.villager(id)), roadside: [{ ...shut, during: "hermit", keepers: [{ villager: "hermit", x: 0.3, out: 0, turn: 0, doing: "fold-arms", high: 1 }] }, { ...shut, x: 12 }] });
    document.body.append(page());
    const cage = () => at('[data-villager="hermit"]');
    const covered = () => spotOf(at('[data-covers="villager hermit"]'));
    const withHim = { ...CAMP, drolleries: ["hermit"] };
    scene.show(withHim);
    await draw();
    expect([cage().textContent, cage().ariaLabel]).toEqual(["Open", "Open"]);
    // An empty one offers nothing.
    expect([...page().querySelectorAll("button")].filter(({ textContent }) => textContent === "Open")).toHaveLength(1);
    const shutUp = covered();
    cage().click();
    expect(picks).toEqual([{ kind: "villager", id: "hermit" }]);
    scene.show({ ...withHim, selected: { kind: "villager", id: "hermit" } });
    await draw(1);
    expect(cage().textContent).toBe("Old hermitTenant");
    expect(covered().x).toBeCloseTo(shutUp.x, -1);
    scene.show(withHim);
    expect(cage().textContent).toBe("Open");
    scene.show(CAMP);
    expect(page().querySelector('[data-villager="hermit"]')).toBeNull();
  });

  it("goes to a villager who does what they are asked to right where they stand", async () => {
    scene.show({ ...CAMP, selected: { kind: "villager", id: "priest" } });
    await draw(10);
    const stood = ringAt();
    expect(Math.abs(camera().position.x - stood.x)).toBeGreaterThan(2);
    expect(scene.prompter?.ask("priest", "bless")).toBe(true);
    await draw(80);
    expect(Vector3.Distance(ringAt(), stood)).toBeLessThan(0.1);
    expect(camera().position.x).toBeCloseTo(stood.x, 1);
  });

  it("goes with the fighter picked to where they are sent by what befell them, and nowhere for anybody else", async () => {
    const band = [...CAMP.band, fighter("d")];
    const hurt = (id: string) => band.map((member) => (member.id === id ? { ...member, recovering: true } : member));
    const selected = { kind: "fighter", id: "d" } as const;
    scene.show({ ...CAMP, selected, band });
    await draw();
    const before = camera().position.clone();
    scene.show({ ...CAMP, selected, band: hurt("a") });
    await draw(30);
    expect(camera().position.equalsWithEpsilon(before)).toBe(true);
    scene.show({ ...CAMP, selected, band: hurt("d") });
    await draw(GOES);
    const healer = layRoad(CAMP.buildings.map(({ id }) => ({ id, heals: id === "healer" }))).plots.find(({ id }) => id === "healer");
    expect(camera().position.z).toBeGreaterThan(before.z);
    expect(Math.abs((healer?.x ?? Number.NaN) - camera().position.x)).toBeLessThan(6);
    expect((healer?.z ?? Number.NaN) - camera().position.z).toBeGreaterThan(6);
  });

  describe("somebody who goes round the camp", () => {
    /** Waits until they have gone on to the next place of their round. */
    const goesOn = async (id: string) => {
      const begun = whereabouts.rounds.get(id);
      await expect.poll(async () => {
        await draw(10);
        return whereabouts.rounds.get(id) !== begun;
      }).toBe(true);
    };

    it.each(["porter", "bonesetter"])("moves the viewer nowhere at a click, however far on they are since the camp last changed (%s)", async (id) => {
      scene.show(CAMP);
      await draw();
      const view = camera().position.clone();
      await goesOn(id);
      scene.show({ ...CAMP, selected: { kind: "villager", id } });
      await draw(30);
      expect(camera().position.equalsWithEpsilon(view)).toBe(true);
    });

    it("moves the viewer nowhere when the camp changes for others, though they have gone on while they were picked", async () => {
      const camp = { ...CAMP, buildings: [], selected: { kind: "fighter", id: "carer" }, band: [fighter("carer"), ...["a", "b"].map((id) => ({ ...fighter(id), recovering: true }))] } as const;
      scene.show(camp);
      await draw();
      const view = camera().position.clone();
      await goesOn("carer");
      scene.show({ ...camp, band: [...camp.band, fighter("new")] });
      await draw(30);
      expect(camera().position.equalsWithEpsilon(view)).toBe(true);
    });
  });

  it("lets a player who goes elsewhere leave the fighter they went with", async () => {
    const selected = { kind: "fighter", id: "c" } as const;
    scene.show({ ...CAMP, selected });
    await draw();
    scene.show({ ...CAMP, selected, band: CAMP.band.map((member) => ({ ...member, recovering: true })) });
    await draw(30);
    at("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: 3000, bubbles: true, cancelable: true }));
    await draw(30);
    const gone = camera().position.clone();
    await draw(30);
    expect(camera().position.equalsWithEpsilon(gone, 0.01)).toBe(true);
  });

  describe("looking about", () => {
    const EYE = 1.6;
    const pointer = (type: string, x: number, y: number, button = 0) => at("canvas").dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button }), { pointerId: 1 }));
    const sweep = (from: readonly [number, number], to: readonly [number, number], button = 0) => {
      pointer("pointerdown", ...from, button);
      pointer("pointermove", ...to);
      pointer("pointerup", ...to, button);
    };
    const RIGHT = 2;
    const wheel = (notches: number, x = SIZE.width / 2, y = SIZE.height / 2, more: WheelEventInit = {}) => at("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: -100 * notches, clientX: x, clientY: y, bubbles: true, cancelable: true, ...more }));
    /** Turns the wheel with Ctrl held, more than 0 to go up. */
    const rise = (notches: number) => wheel(-notches, undefined, undefined, { ctrlKey: true });
    /** How far off the middle of the picture a spot in the camp is seen, as a share of the way to its edge. */
    const offMiddle = (spot: Vector3) => {
      const { x, y } = Vector3.TransformCoordinates(spot, camera().getViewMatrix(true).multiply(camera().getProjectionMatrix(true)));
      return Math.hypot(x, y);
    };
    /** Where a fighter's button lies in the window: over their figure. */
    const figureOf = (id: string) => {
      const { style } = at(`[data-fighter="${id}"]`);
      const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(style.transform) ?? [];
      return { x: Number(x), y: Number(y) };
    };

    it("goes up to whoever is pointed at with the wheel, whatever comes under the pointer on the way, and straight back to where the player came in", async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      const { fighters } = whereabouts.band;
      const fighter = fighters.find(({ id }) => id === "b");
      if (!fighter) throw new Error("Nobody there");
      const { x, y } = figureOf("b");
      at('[data-fighter="b"]').dispatchEvent(new MouseEvent("pointerenter"));
      for (let notch = 0; notch < 12; notch++) {
        wheel(1, x, y);
        await draw(1);
      }
      await draw(10);
      const them = new Vector3(fighter.x, EYE, fighter.z);
      expect(Vector3.Distance(camera().position, them)).toBeLessThan(6);
      expect(offMiddle(them)).toBeLessThan(0.4);
      sweep([600, 400], [750, 300], RIGHT);
      wheel(-15);
      await draw(10);
      expect(camera().position.equalsWithEpsilon(start, 0.01)).toBe(true);
      expect(camera().rotation.y).toBeCloseTo(0, 3);
    });

    it("goes straight up and down with the wheel and Ctrl held, over the ground, the way it looks unchanged, and stays as high while it moves about", async () => {
      scene.show(CAMP);
      await draw();
      const [start, gaze] = [camera().position.clone(), camera().rotation.clone()];
      rise(3);
      await draw(5);
      const up = camera().position.clone();
      expect(up.y).toBeGreaterThan(start.y + 4);
      expect([up.x, up.z]).toEqual([expect.closeTo(start.x), expect.closeTo(start.z)]);
      expect(camera().rotation.equalsWithEpsilon(gaze, 0.001)).toBe(true);
      sweep([600, 500], [600, 600]);
      await draw(5);
      expect(camera().position.z).toBeGreaterThan(start.z + 1);
      expect(camera().position.y).toBeGreaterThan(up.y - 0.5);

      rise(-40);
      await draw(5);
      const low = camera().position.clone();
      expect(low.y).toBeLessThan(start.y - 3);
      expect(low.y).toBeGreaterThan(EYE);
      // However long the wheel was turned the other way, each notch is seen at once.
      rise(1);
      await draw(5);
      expect(camera().position.y).toBeGreaterThan(low.y + 1);
      wheel(-30);
      await draw(10);
      expect(camera().position.equalsWithEpsilon(start, 0.1)).toBe(true);
    });

    it("comes to its usual height on the way up to somebody, from however high or low", async () => {
      scene.show(CAMP);
      await draw();
      const fighter = whereabouts.band.fighters.find(({ id }) => id === "b");
      if (!fighter) throw new Error("Nobody there");
      const them = new Vector3(fighter.x, EYE, fighter.z);
      for (const notches of [2, -40]) {
        rise(notches);
        await draw(5);
        const { x, y } = figureOf("b");
        at('[data-fighter="b"]').dispatchEvent(new MouseEvent("pointerenter"));
        wheel(14, x, y);
        await draw(10);
        expect(Vector3.Distance(camera().position, them)).toBeLessThan(6);
        expect(offMiddle(them)).toBeLessThan(0.4);
        wheel(-30);
        await draw(10);
      }
    });

    it("walks up to a building picked at its usual height, however high it was, and back as high as before", async () => {
      const pick = async (selected: CampTarget | null) => {
        scene.show({ ...CAMP, selected });
        await draw(60);
        return camera().position.clone();
      };
      scene.show(CAMP);
      await draw();
      at('[data-covers="building smithy"]').click();
      const near = await pick({ kind: "building", id: "smithy" });
      await pick(null);
      rise(4);
      await draw(5);
      const high = camera().position.clone();
      at('[data-covers="building smithy"]').click();
      expect(Vector3.Distance(await pick({ kind: "building", id: "smithy" }), near)).toBeLessThan(0.1);
      expect(Vector3.Distance(await pick(null), high)).toBeLessThan(0.1);
    });

    it("lights up whoever is pointed at less from near, so that they can be seen", async () => {
      const light = () => Number(at('[data-covers="fighter b"]').style.getPropertyValue("--light"));
      scene.show(CAMP);
      await draw();
      expect(light()).toBe(1);
      const { x, y } = figureOf("b");
      at('[data-fighter="b"]').dispatchEvent(new MouseEvent("pointerenter"));
      wheel(12, x, y);
      await draw(10);
      expect(light()).toBeGreaterThan(0);
      expect(light()).toBeLessThan(0.5);
    });

    it("moves with the ground under the pointer, no further back than the camp's near end", async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      sweep([600, 500], [600, 600]);
      await draw(5);
      expect(camera().position.z).toBeGreaterThan(start.z + 1);
      sweep([600, 700], [400, -9000]);
      await draw(10);
      expect(camera().position.z).toBeGreaterThan(start.z - 12);
      expect(camera().position.x).toBeGreaterThan(1);
    });

    it("turns to what it looks at from the side and from above, but neither round behind it nor under the ground", async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      const middle = new Vector3(0, 1, 0);
      const seen = offMiddle(middle);
      sweep([600, 400], [700, 440], RIGHT);
      await draw(5);
      expect(camera().position.x).toBeLessThan(start.x - 5);
      expect(camera().position.y).toBeGreaterThan(start.y + 2);
      expect(offMiddle(middle)).toBeCloseTo(seen, 1);
      sweep([600, 400], [9000, -9000], RIGHT);
      await draw(5);
      expect(camera().position.z).toBeLessThan(0);
      expect(camera().position.y).toBeGreaterThan(EYE);
    });

    it("moves, turns and nears by the keys of a battle too, for as long as they are held, and not while the player is elsewhere", async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      key("keydown", "KeyW");
      await draw(5);
      key("keyup", "KeyW");
      await draw(5);
      const on = camera().position.clone();
      expect(on.z).toBeGreaterThan(start.z + 3);
      await draw(5);
      expect(camera().position.equalsWithEpsilon(on, 0.01)).toBe(true);
      key("keydown", "KeyE");
      key("keydown", "Equal");
      await draw(5);
      key("keyup", "KeyE");
      key("keyup", "Equal");
      expect(camera().rotation.y).toBeGreaterThan(0.1);
      expect(camera().position.y).toBeLessThan(on.y);
      await draw(5);
      const before = camera().position.clone();
      scene.setShown(false);
      key("keydown", "KeyD");
      scene.setShown(true);
      await draw(5);
      expect(camera().position.equalsWithEpsilon(before, 0.01)).toBe(true);
    });

    it("tells each way the player looks about", async () => {
      scene.show(CAMP);
      await draw();
      moments = [];
      sweep([600, 500], [600, 520]);
      sweep([600, 500], [600, 520], RIGHT);
      wheel(1);
      rise(1);
      expect(moments).toEqual([{ type: "steered", how: "moves" }, { type: "steered", how: "looksRound" }, { type: "steered", how: "nears" }, { type: "steered", how: "rises" }]);
    });
  });

  it("comes into sight whole: hidden and undrawn until everything in it is there", async () => {
    let bringGate = () => {};
    gate = new Promise((resolve) => {
      bringGate = resolve;
    });
    scene.show(CAMP);
    await draw();
    expect(page().classList.contains("curtained")).toBe(true);
    expect(drawn().getFrameId()).toBe(0);
    expect(moments).toEqual([]);
    bringGate();
    await draw(3);
    expect(page().classList.contains("curtained")).toBe(false);
    expect(moments).toEqual([{ type: "opened" }]);
    expect(drawn().getFrameId()).toBeGreaterThan(0);
    // The buttons already lie where the camera shows their buildings.
    const plate = at('[data-plot="smithy"]').style.cssText;
    scene.show(CAMP);
    await draw(1);
    expect(at('[data-plot="smithy"]').style.cssText).toBe(plate);
    // What is raised later comes into a camp that stays in sight.
    scene.show({ ...CAMP, buildings: [building("smithy", 2)] });
    stage.engine._renderLoop();
    expect(page().classList.contains("curtained")).toBe(false);
  });

  it("shows what there is to a player who has waited long enough", async () => {
    gate = new Promise(() => undefined);
    scene.show(CAMP);
    let now = performance.now();
    vi.spyOn(performance, "now").mockImplementation(() => (now += 1000));
    await draw(13);
    expect(page().classList.contains("curtained")).toBe(false);
    expect(page().dataset["state"]).toBe("loading");
  });

  it("starts where on the road the player went last, once drawn anew", async () => {
    whereabouts.view = { x: -2, z: 22, up: 1, away: 10, turn: 0, tilt: 0.3 };
    scene.show(CAMP);
    await draw();
    expect(camera().position.z).toBeCloseTo(22 - 10 * Math.cos(aboveOf({ tilt: 0.3, away: 10 })), 1);
    expect(camera().position.x).toBeCloseTo(-2, 1);
  });

  it("is looked at anew once it has moved down the road, but not for somebody new in it", async () => {
    const [atTheGate, further] = CAMP_PLACES;
    scene.show({ ...CAMP, place: atTheGate! });
    await draw();
    whereabouts.view = { x: -2, z: 50, up: 1, away: 10, turn: 0, tilt: 0.3 };
    scene.show({ ...CAMP, place: atTheGate!, buildings: CAMP.buildings.slice(1) });
    expect(whereabouts.view).not.toBeNull();
    scene.show({ ...CAMP, place: further! });
    expect(whereabouts.view).toBeNull();
  });

  it("is looked at right before the gate while the band has no camp, and anew once it has one", async () => {
    scene.show({ ...CAMP, buildings: [], missions: [], place: BEFORE_ANY_CAMP });
    await draw();
    const before = camera().position.z;
    whereabouts.view = { x: -2, z: 60, up: 1, away: 10, turn: 0, tilt: 0.3 };
    scene.show({ ...CAMP, place: CAMP_PLACES[0]! });
    expect(whereabouts.view).toBeNull();
    await draw();
    expect(camera().position.z).toBeLessThan(before - 10);
  });

  it("rests while it is put away", async () => {
    scene.show(CAMP);
    await draw();
    scene.setShown(false);
    const before = drawn().getRenderId();
    await draw(3);
    expect(drawn().getRenderId()).toBe(before);
    scene.setShown(true);
    await draw(1);
    expect(drawn().getRenderId()).toBeGreaterThan(before);
  });

  it("shows the rest of the camp when one model or figure can't be read", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    missing = "/gate.glb";
    scene.show(CAMP);
    await draw();
    expect(warned).toHaveBeenCalled();
    expect(page().dataset["state"]).toBe("ready");
    expect(bodies()).toBeGreaterThanOrEqual(CAMP.band.length);
  });

  describe("its board that counts missions without a death", () => {
    const COUNTED: CampSceneModel = { ...CAMP, drolleries: ["counted"], tally: { counts: "Without a death", count: 3, best: "" } };
    const chalked = () => drawn().meshes.filter((mesh) => mesh.name === "tally");
    const lids = () => reads.filter((url) => url.includes("lid")).length;

    it("stands there with its strokes only while there is that drollery, and is chalked on anew only when there are more or fewer", async () => {
      scene.show(CAMP);
      await draw();
      expect([lids(), chalked().length, page().querySelector(".coffin-lid")]).toEqual([0, 0, null]);
      scene.show(COUNTED);
      await draw();
      expect([lids(), chalked().length]).toEqual([1, 1]);
      scene.show({ ...COUNTED, selected: { kind: "hire" } });
      scene.show({ ...COUNTED, tally: { ...COUNTED.tally!, count: 0 } });
      await draw();
      expect(written).toEqual([3, 0]);
      expect(chalked()).toHaveLength(1);
      scene.show(CAMP);
      await draw();
      expect([chalked().length, page().querySelector(".coffin-lid")]).toEqual([0, null]);
    });

    it("says its number to whoever points at it, and is picked at a click", async () => {
      scene.show(COUNTED);
      await draw();
      expect(at(".coffin-lid").textContent).toContain("3");
      at(".coffin-lid").click();
      expect(picks).toEqual([{ kind: "tally" }]);
    });
  });

  describe("its mission board", () => {
    const nailed = () => drawn().meshes.filter((mesh) => mesh.name === "mission sheets");
    const corners = () => nailed()[0]?.getTotalVertices() ?? 0;
    /** A room for the missions in the middle of the view. */
    const ROOM = { left: 200, top: 200, wide: 800, high: 330 };
    /** Whoever is nearer to the board than this stands before it, in metres. */
    const CLOSE = 5;
    /** How far past the room a sheet's foot may be seen, in pixels, as it curls towards the viewer. */
    const NEAR = 15;
    const boardAt = LOOK.gathering.scenery[0] ?? { x: Number.NaN, z: Number.NaN };
    const fromBoard = () => Math.hypot(camera().position.x - boardAt.x, camera().position.z - boardAt.z);
    /** Whether it is in the picture: pixel art is drawn from lists of its own. */
    const isSeen = (mesh: AbstractMesh | undefined) => mesh !== undefined && drawn().customRenderTargets.every(({ name, renderList }) => name !== "pixel points" || renderList?.includes(mesh));
    const board = () => {
      if (!scene.board) throw new Error("No board");
      return scene.board;
    };

    it("has a sheet nailed up for each mission, and others only when the missions change", async () => {
      scene.show(CAMP);
      await draw(2);
      const three = corners();
      expect(nailed()).toHaveLength(1);
      scene.show({ ...CAMP, selected: { kind: "hire" } });
      expect(asked).toEqual([["mill", "vault", "crypt"]]);
      scene.show({ ...CAMP, missions: [mission("mill")] });
      await draw(2);
      expect(asked).toHaveLength(2);
      expect(nailed()).toHaveLength(1);
      expect(corners()).toBe(three / 3);
      expect(isSeen(nailed()[0])).toBe(true);
      scene.show({ ...CAMP, missions: [] });
      await draw(2);
      expect(nailed()).toHaveLength(0);
    });

    it("stands bare where the sheets can't be drawn", async () => {
      const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      drawSheets = () => Promise.reject(new Error("no canvas"));
      scene.show(CAMP);
      await draw();
      expect(warned).toHaveBeenCalledOnce();
      expect(nailed()).toHaveLength(0);
      expect(page().dataset["state"]).toBe("ready");
    });

    /** Sheets laid over the scene that hide its own from halfway on, and write down where they were told those are. */
    function sheetsOver() {
      const told: { readonly nailed: readonly SheetSight[]; readonly way: number }[] = [];
      const leave = vi.fn<() => void>();
      const place = new Place();
      const element = elementOf({ ...box({}), place });
      const over: SheetsOver = {
        over: place,
        leave,
        room: () => ROOM,
        follow(nailed, way) {
          told.push({ nailed, way });
          return way > 0.5;
        },
      };
      return { over, told, leave, element };
    }

    it("is walked up to and back from, with its own sheets out of the way while it is read, and the camp still there to be clicked", async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      const come = vi.fn();
      const { over, told } = sheetsOver();
      void board().comeUp(over, false).then(come);
      await draw(2);
      expect(at(".view-overlay").hidden).toBe(false);
      expect(fromBoard()).toBeGreaterThan(CLOSE);
      expect(come).not.toHaveBeenCalled();
      expect(nailed()[0]?.isEnabled()).toBe(true);
      await draw(WALK);
      expect(come).toHaveBeenCalledOnce();
      expect(fromBoard()).toBeLessThan(CLOSE);
      expect(camera().position.z).toBeLessThan(boardAt.z);
      expect(nailed()[0]?.isEnabled()).toBe(false);
      // The three of them side by side in the room, each with its corners clockwise from the top left.
      const seen = told.at(-1);
      expect(seen?.way).toBe(1);
      expect(seen?.nailed).toHaveLength(3);
      for (const { now, close } of seen?.nailed ?? []) {
        const [a, b, c, d] = now ?? [];
        expect(a!.x).toBeLessThan(b!.x);
        expect(b!.y).toBeLessThan(c!.y);
        expect(d!.x).toBeLessThan(c!.x);
        expect(a!.x).toBeGreaterThan(ROOM.left - NEAR);
        expect(c!.x).toBeLessThan(ROOM.left + ROOM.wide + NEAR);
        // Whoever is there sees them as was foretold on the way.
        expect(a!.x).toBeCloseTo(close[0].x, 1);
        expect(c!.y).toBeCloseTo(close[2].y, 1);
      }
      const lefts = seen?.nailed.map(({ now }) => now?.[0].x ?? Number.NaN) ?? [];
      expect(lefts).toEqual([...lefts].sort((one, other) => one - other));
      const back = vi.fn();
      void board().goBack(false).then(back);
      await draw(2);
      expect(back).not.toHaveBeenCalled();
      expect(nailed()[0]?.isEnabled()).toBe(false);
      await draw(WALK);
      expect(back).toHaveBeenCalledOnce();
      expect(told.at(-1)?.way).toBe(0);
      expect(nailed()[0]?.isEnabled()).toBe(true);
      expect(camera().position.subtract(start).length()).toBeLessThan(0.01);
    });

    it("is set off for the moment it is asked for, the first step the longest, and left as quickly", async () => {
      scene.show(CAMP);
      await draw();
      const steps = async () => {
        const passed: number[] = [];
        for (let before = camera().position.clone(); passed.length < 5; before = camera().position.clone()) {
          await draw(1);
          passed.push(camera().position.subtract(before).length());
        }
        return passed;
      };
      for (const go of [() => board().comeUp(sheetsOver().over, false), () => board().goBack(false)]) {
        void go();
        const passed = await steps();
        expect(passed[0]).toBeGreaterThan(0.5);
        expect(passed).toEqual(passed.toSorted((one, other) => other - one));
        await draw(WALK);
      }
    });

    /** Brings the player before the board from where they came in, with the sheets laid over the camp's page; they leave as the screen has them, once told to. */
    const standBefore = async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      const { over, leave, element } = sheetsOver();
      page().after(element);
      leave.mockImplementation(() => void board().goBack(false));
      scene.show({ ...CAMP, selected: { kind: "missions" } });
      void board().comeUp(over, false);
      await draw(WALK * 2);
      return { start, leave, sheet: element };
    };
    const turnWheel = (over: HTMLElement, notches: number) => over.dispatchEvent(new WheelEvent("wheel", { deltaY: -100 * notches, clientX: SIZE.width / 2, clientY: SIZE.height / 2, bubbles: true, cancelable: true }));
    const press = (over: HTMLElement, button: number) => {
      const pointer = (type: string, x: number) => over.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 300, button }), { pointerId: 1 }));
      pointer("pointerdown", 600);
      pointer("pointermove", 640);
      pointer("pointerup", 640);
    };
    const hold = async (code: string) => {
      key("keydown", code);
      await draw(1);
      key("keyup", code);
    };

    it.each<readonly [string, (sheet: HTMLElement) => unknown]>([
      ["turning the wheel back over a sheet", (sheet) => turnWheel(sheet, -1)],
      ["turning it back beside the sheets", () => turnWheel(at("canvas"), -1)],
      ["dragging a sheet", (sheet) => press(sheet, 0)],
      ["looking round", (sheet) => press(sheet, 2)],
      ["a key to move", () => hold("KeyA")],
      ["a key to go back", () => hold("Minus")],
    ])("is left by %s, for a place near it, where the player then stays", async (_how, steer) => {
      const { start, leave, sheet } = await standBefore();
      const there = fromBoard();
      await steer(sheet);
      expect(leave).toHaveBeenCalledOnce();
      scene.show(CAMP);
      await draw(WALK * 2);
      expect(fromBoard()).toBeGreaterThan(there);
      expect(fromBoard()).toBeLessThan(Math.hypot(start.x - boardAt.x, start.z - boardAt.z) * 0.8);
      const stays = camera().position.clone();
      await draw(WALK);
      expect(camera().position.equalsWithEpsilon(stays, 0.01)).toBe(true);
      expect(nailed()[0]?.isEnabled()).toBe(true);
      // Steered on from there, nobody is told to leave again.
      turnWheel(at("canvas"), -1);
      expect(leave).toHaveBeenCalledOnce();
    });

    it("is as near as one gets to it: nothing brings the player nearer, nor away from the missions meanwhile", async () => {
      const { leave, sheet } = await standBefore();
      const there = camera().position.clone();
      turnWheel(sheet, 3);
      turnWheel(at("canvas"), 3);
      await hold("Equal");
      await draw(WALK);
      expect(leave).not.toHaveBeenCalled();
      expect(camera().position.equalsWithEpsilon(there, 0.001)).toBe(true);
    });

    it("is one more place to come up to, as a building is: from there on to a building, and then back to where the player stood before both", async () => {
      const { start } = await standBefore();
      const beforeBoard = camera().position.clone();
      void board().goBack(false);
      at('[data-covers="building smithy"]').click();
      scene.show({ ...CAMP, selected: { kind: "building", id: "smithy" } });
      await draw(60);
      for (const place of [start, beforeBoard]) expect(Vector3.Distance(camera().position, place)).toBeGreaterThan(CLOSE);
      scene.show(CAMP);
      await draw(60);
      expect(camera().position.equalsWithEpsilon(start, 0.01)).toBe(true);
    });

    it("neither lights up nor has a ring while the player stands before it", async () => {
      await standBefore();
      expect(rings()).toBe(0);
      expect(at('[data-covers="missions"]').classList.contains("unlit")).toBe(true);
      void board().goBack(false);
      scene.show(CAMP);
      await draw(60);
      expect(at('[data-covers="missions"]').classList.contains("unlit")).toBe(false);
    });

    it("is its planks alone for whoever stands before it, as the camp is seen under and over them", async () => {
      await standBefore();
      const { x, y, right, foot } = spotOf(at('[data-covers="missions"]'));
      expect(y).toBeGreaterThan(0);
      expect(foot).toBeLessThan(SIZE.height);
      const middle = ROOM.top + ROOM.high / 2;
      expect(y).toBeLessThan(middle);
      expect(foot).toBeGreaterThan(middle);
      expect(right - x).toBeGreaterThan(ROOM.wide * 0.9);
    });

    it("is left for where the player stood before it, though the camp was drawn anew meanwhile", async () => {
      const { start } = await standBefore();
      scene.dispose();
      await stage.leave();
      stage = new NullStage(SIZE.width, SIZE.height);
      scene = makeScene();
      document.body.append(page());
      void board().comeUp(sheetsOver().over, true);
      scene.show({ ...CAMP, selected: { kind: "missions" } });
      await draw();
      expect(fromBoard()).toBeLessThan(CLOSE);
      void board().goBack(false);
      await draw(60);
      expect(camera().position.equalsWithEpsilon(start, 0.01)).toBe(true);
    });

    it("is stood before at once, but only once the camp round it is there", async () => {
      const come = vi.fn();
      void board().comeUp(sheetsOver().over, true).then(come);
      scene.show(CAMP);
      stage.engine._renderLoop();
      expect(come).not.toHaveBeenCalled();
      await draw();
      expect(come).toHaveBeenCalledOnce();
      expect(fromBoard()).toBeLessThan(CLOSE);
      expect(nailed()[0]?.isEnabled()).toBe(false);
    });

    it("is left at once by whoever comes back from elsewhere, who is where they were on the road", async () => {
      scene.show(CAMP);
      await draw();
      const start = camera().position.clone();
      void board().comeUp(sheetsOver().over, true);
      await draw(2);
      scene.setShown(false);
      const back = vi.fn();
      void board().goBack(true).then(back);
      scene.setShown(true);
      await settle();
      expect(back).toHaveBeenCalledOnce();
      expect(at(".view-overlay").hidden).toBe(false);
      await draw();
      expect(camera().position.subtract(start).length()).toBeLessThan(0.01);
      expect(nailed()[0]?.isEnabled()).toBe(true);
    });

    it("lets whoever is on the way back look elsewhere", async () => {
      scene.show(CAMP);
      await draw();
      void board().comeUp(sheetsOver().over, true);
      await draw(2);
      const back = vi.fn();
      void board().goBack(false).then(back);
      await draw(2);
      scene.setShown(false);
      await settle();
      expect(back).toHaveBeenCalledOnce();
      expect(nailed()[0]?.isEnabled()).toBe(true);
    });
  });
});
