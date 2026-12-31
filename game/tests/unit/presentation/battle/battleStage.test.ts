import { Color3, DirectionalLight, HemisphericLight, Mesh, NullEngine, Scene } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FieldPicture, FighterShown } from "../../../../src/application/view/battle/battlePicture";
import type { BattleMoment } from "../../../../src/application/view/battle/battleToShow";
import { hexesOver } from "../../../../src/composition/battlefieldProviders";
import type { PropDefinition } from "../../../../src/domain/model/battlefield";
import type { FighterLook } from "../../../../src/domain/model/look";
import type { PropKind } from "../../../../src/domain/model/scenery";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { BabylonFigures } from "../../../../src/presentation/battle/babylon/babylonFigures";
import { BabylonProps } from "../../../../src/presentation/battle/babylon/babylonProps";
import type { BakeOptions } from "../../../../src/presentation/battle/babylon/bakedBody";
import { bakeBody } from "../../../../src/presentation/battle/babylon/bakedBody";
import type { BakedPart } from "../../../../src/presentation/battle/babylon/bakedPart";
import { engineVector } from "../../../../src/presentation/battle/babylon/engineSpace";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import { InstanceBatch } from "../../../../src/presentation/battle/babylon/instanceBatch";
import { ModelLibrary } from "../../../../src/presentation/battle/babylon/modelLibrary";
import { partName } from "../../../../src/presentation/battle/babylon/modelPieces";
import { applyMood } from "../../../../src/presentation/battle/babylon/mood";
import { placeholderShape } from "../../../../src/presentation/battle/babylon/placeholders";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { SmoothBoard } from "../../../../src/presentation/battle/babylon/smoothBoard";
import { LEAST_HIGH, mostHigh } from "../../../../src/presentation/battle/boardSight";
import { FALLS } from "../../../../src/presentation/battle/crowd/falls";
import { FighterCrowd } from "../../../../src/presentation/battle/crowd/fighterCrowd";
import type { FighterFigure } from "../../../../src/presentation/battle/fighterFigure";
import { figureOf } from "../../../../src/presentation/battle/fighterFigure";
import { fraction } from "../../../../src/presentation/battle/fraction";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import { BattleStage } from "../../../../src/presentation/battle/stage/battleStage";
import { BoardScenery } from "../../../../src/presentation/battle/stage/scenery/boardScenery";
import { BAKE_FPS } from "../../../../src/presentation/figures/body";
import { Matrix, spotIn } from "../../../../src/presentation/space/matrix";
import { Vector3 } from "../../../../src/presentation/space/vector3";
import { tinyFigure, tinyPart } from "../../admin/stage/tinyModels";
import { atOnce } from "../../support/atOnce";
import { propOf } from "../../support/battleFixtures";
import { fieldOf, shownBoard, shownFighter } from "../../support/battleShown";

/** A prop's width, in metres: much wider than a fighter. */
const HOUSE_WIDTH = 6;
const ground = slabGround(hexesOver);
/** Seconds to a frame. */
const STEP = 1 / 60;
const FILES: Record<string, Uint8Array> = {
  [modelPath("bodies", "man")]: tinyFigure(),
  [modelPath("bodies", "reeling")]: tinyFigure(["body"], undefined, undefined, ["idle", "walk", "hit", "death", "reload"]),
  [modelPath("bodies", "falling")]: tinyFigure(["body"], undefined, undefined, ["idle", ...FALLS]),
  [modelPath("parts", "club")]: tinyPart(),
  [modelPath("props", "house")]: tinyPart(HOUSE_WIDTH),
  [modelPath("props", "broken")]: new Uint8Array([1, 2, 3]),
  [modelPath("bodies", "broken")]: new Uint8Array([1, 2, 3]),
};
const MADE = new Set(Object.keys(FILES));
const modelUrl: ModelUrl = (collection, id) => (MADE.has(modelPath(collection, id)) ? modelPath(collection, id) : null);
/** What the battle tells of a blow by "b" at "a". */
const blowAt = (wounds: number): BattleMoment => ({ type: "blowLanded", attackerId: "b", defenderId: "a", wounds, isCritical: false });
const LOOK: FighterLook = { body: "man", skin: "#c08060", head: null, hat: null, rightHand: "club", leftHand: null, back: null, clothes: {} };
const FIGURE = figureOf(LOOK, modelUrl, () => null) as FighterFigure;
/** One that has a clip for being hit. */
const REELING: FighterFigure = { ...FIGURE, body: modelPath("bodies", "reeling") };
/** One that can fall every way there is. */
const FALLING: FighterFigure = { ...FIGURE, body: modelPath("bodies", "falling") };
/** The tiny figure holds its club at the one socket it has. */
const HOLDING: FighterFigure = { ...FIGURE, held: [{ model: modelPath("parts", "club"), bone: "socket_hand_r", fit: null }, { model: modelPath("parts", "club"), bone: "socket_none", fit: null }] };
/** The club raised half a metre along the socket's own up. */
const RAISED: FighterFigure = { ...FIGURE, held: [{ model: modelPath("parts", "club"), bone: "socket_hand_r", fit: { turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0.5, z: 0 } } }] };

let engine: NullEngine;
let reads: string[];
const read = (url: string) => {
  reads.push(url);
  const file = FILES[url];
  return file ? Promise.resolve(file) : Promise.reject(new Error("no such file"));
};

beforeEach(() => {
  engine = new NullEngine();
  reads = [];
});

afterEach(() => engine.dispose());

/** Lets pending loads finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const drawnCount = (scene: Scene, name: string) => scene.meshes.filter((mesh): mesh is Mesh => mesh instanceof Mesh && mesh.name.includes(name) && mesh.isVisible).reduce((sum, mesh) => sum + mesh.thinInstanceCount, 0);

describe("placeholders", () => {
  const KINDS: readonly PropKind[] = ["building", "furniture", "light", "tree", "rock", "wall", "other"];

  it("build a stand-in for every kind of prop, each with something to draw", () => {
    for (const kind of KINDS) {
      const shape = placeholderShape(propOf("thing", { width: 3, depth: 2, height: 3 }, { kind, shape: "nothing-known" }), 7);
      expect(shape.size).toBeGreaterThan(0);
      for (const data of shape.values()) expect(data.positions?.length).toBeGreaterThan(0);
    }
  });

  it("read shape names loosely, and vary seeded details", () => {
    const lamp = (shape: string) => placeholderShape(propOf("lamp", { height: 3 }, { shape, kind: "other" }), 1);
    expect([...lamp("Lamp post").keys()]).toEqual([...lamp("lamp_post").keys()]);
    expect(lamp("lamp-post").has("glow")).toBe(true);
    for (const shape of ["house", "dead-tree", "rock", "wall", "crate", "barrel", "fence", "table", "chair", "stalagmite"]) expect(placeholderShape(propOf(shape, { width: 2, depth: 2, height: 2 }, { shape }), 3).size).toBeGreaterThan(0);
    const tree = (seed: number) => placeholderShape(propOf("tree", { height: 5 }, { shape: "dead-tree" }), seed).get("bark")?.positions;
    expect(tree(1)).not.toEqual(tree(2));
  });

  it("make repeatable fractions from whole numbers", () => {
    expect(fraction(42)).toBe(fraction(42));
    expect(fraction(42)).toBeGreaterThanOrEqual(0);
    expect(fraction(42)).toBeLessThan(1);
  });
});

describe("the board's scenery", () => {
  const HOUSE = propOf("house", { width: HOUSE_WIDTH, depth: 4, height: 5 }, { kind: "building", shape: "house" });
  const LAMP = propOf("lamp", { height: 3 }, { kind: "light", shape: "lamp-post", glow: "#ffaa33" });
  const TREE = propOf("tree", { height: 5 }, { kind: "tree", shape: "dead-tree" });
  const BROKEN = propOf("broken", {}, { shape: "crate" });
  const PROPS: readonly PropDefinition[] = [HOUSE, LAMP, TREE, BROKEN];

  function scenery() {
    const scene = new Scene(engine);
    const props = new BabylonProps(scene, new FlatSurfaces(scene), new ModelLibrary(scene, read));
    return { scene, props, scenery: new BoardScenery(props, modelUrl) };
  }

  const board = shownBoard({
    pieces: [
      { propId: "house", at: { x: 3, z: 10 }, turn: 1 },
      { propId: "house", at: { x: 17, z: 10 }, turn: 3 },
      ...Array.from({ length: 9 }, (_, index) => ({ propId: "lamp", at: { x: 1 + index * 2, z: 6 }, turn: 0 as const })),
      { propId: "tree", at: { x: 10, z: 15 }, turn: 0 },
      { propId: "broken", at: { x: 10, z: 3 }, turn: 2 },
    ],
  });

  it("is each prop drawn once for all its pieces, put up once every model has loaded", async () => {
    const { scene, props, scenery: shown } = scenery();
    const before = vi.fn(() => expect(props.drawn).toEqual([]));
    expect(await shown.show({ board, props: PROPS }, before)).toBe(true);
    expect(before).toHaveBeenCalledOnce();
    expect(drawnCount(scene, "house")).toBe(2);
    expect(scene.meshes.filter((mesh) => mesh.name.startsWith("lamp ")).every((mesh) => (mesh as Mesh).thinInstanceCount === 9)).toBe(true);
    // A model that can't be read is drawn as its stand-in.
    expect(scene.meshes.some((mesh) => mesh.name.startsWith("broken ") && (mesh as Mesh).thinInstanceCount === 1)).toBe(true);
    expect(props.drawn.length).toBeGreaterThan(0);
    expect(reads).toEqual([modelPath("props", "house"), modelPath("props", "broken")]);
  });

  it("gives way to the next board's, and nothing is put up for a board overtaken before it loaded", async () => {
    const { scene, props, scenery: shown } = scenery();
    const overtaken = vi.fn();
    const first = shown.show({ board, props: PROPS }, overtaken);
    const second = shown.show({ board: shownBoard(), props: PROPS }, () => undefined);
    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(overtaken).not.toHaveBeenCalled();
    expect(drawnCount(scene, "house")).toBe(0);
    await shown.show({ board, props: PROPS }, () => undefined);
    expect(drawnCount(scene, "house")).toBe(2);
    shown.dispose();
    expect(props.drawn).toEqual([]);
  });
});

describe("baked bodies", () => {
  async function baked(wanted: ReadonlySet<string>, options: BakeOptions = {}) {
    const scene = new Scene(engine);
    const container = await new ModelLibrary(scene, read).get(modelPath("bodies", "man"));
    return atOnce(bakeBody("man", container, scene, wanted, options));
  }

  /** The rows that move a part. */
  const recording = ({ mesh }: BakedPart) => mesh.bakedVertexAnimationManager;

  it("bake only the clips asked for, one after another, and record each socket", async () => {
    const body = await baked(new Set(["walk", "death"]));
    expect([...body.clips.keys()]).toEqual(["walk"]);
    const walk = body.clips.get("walk")!;
    expect(walk.start).toBe(0);
    // The tiny figure's clips last a second: a row for each baked frame, both ends included.
    expect(walk.end).toBe(BAKE_FPS);
    expect(body.parts.map((part) => part.name).sort()).toEqual(["body", "head"]);
    expect(body.sockets.get("socket_hand_r")).toHaveLength(16 * (walk.end + 1));
  });

  it("give a clip as many rows a second as asked for, and record where each joint is in all of them", async () => {
    const body = await baked(new Set(["idle", "walk"]), { rates: new Map([["walk", 2 * BAKE_FPS]]) });
    const [idle, walk] = [body.clips.get("idle")!, body.clips.get("walk")!];
    expect(walk.end - walk.start).toBe(2 * (idle.end - idle.start));
    expect([idle.rate, walk.rate]).toEqual([BAKE_FPS, 2 * BAKE_FPS]);
    expect(body.joints.length).toBeGreaterThan(0);
    for (const joint of body.joints) expect(joint).toHaveLength(3 * (Math.max(idle.end, walk.end) + 1));
  });

  it("share one recording between meshes placed alike", async () => {
    const body = await baked(new Set(["idle", "walk"]));
    const [first, second] = body.parts;
    expect(recording(first!)).toBe(recording(second!));
    // A row for each frame of every clip.
    expect(recording(first!)!.texture!.getSize().height).toBe(body.clips.get("walk")!.end + 1);
  });

  it("record the rest pose when no clip asked for is there", async () => {
    const body = await baked(new Set());
    expect(body.clips.size).toBe(0);
    expect(recording(body.parts[0]!)!.texture!.getSize().height).toBe(1);
  });

  it("refuse a model without a skeleton", async () => {
    const scene = new Scene(engine);
    const container = await new ModelLibrary(scene, read).get(modelPath("parts", "club"));
    expect(() => atOnce(bakeBody("club", container, scene, new Set()))).toThrow();
  });

  it("name a mesh as its model did", () => {
    expect(partName({ name: "baked body_primitive1" })).toBe("body");
    expect(partName({ name: "baked eyes.001" })).toBe("eyes");
  });
});

describe("a body being made ready", () => {
  it("is out of sight until it is done, as the picture goes on beside it", async () => {
    const scene = new Scene(engine);
    const container = await new ModelLibrary(scene, read).get(modelPath("bodies", "man"));
    const steps = bakeBody("man", container, scene, new Set(["idle", "walk"]));
    let count = 0;
    for (; !steps.next().done; count += 1) expect(scene.meshes.filter((mesh) => mesh.name.startsWith("baked") && mesh.isVisible && mesh.getTotalVertices() > 0)).toEqual([]);
    expect(count).toBeGreaterThan(2);
  });
});

describe("the fighter crowd", () => {
  async function crowdWith(fighters: readonly FighterShown[], figure: FighterFigure | null = FIGURE) {
    const scene = new Scene(engine);
    const figures = new BabylonFigures(scene, new ModelLibrary(scene, read));
    const crowd = new FighterCrowd(figures);
    crowd.draw(fighters, () => figure, 0);
    expect(crowd.loading).toBe(true);
    await crowd.settled();
    await settle();
    crowd.draw(fighters, () => figure, 0.1);
    await crowd.settled();
    return { scene, crowd, figures };
  }

  it("draws every fighter's shown meshes as instances of one mesh each, once its body has loaded", async () => {
    const fighters = [shownFighter("a", "south"), shownFighter("b", "north", { at: { x: 5, z: 5 }, activity: "walking" })];
    const { scene, crowd, figures } = await crowdWith(fighters);
    expect(crowd.loading).toBe(false);
    expect(drawnCount(scene, "baked body")).toBe(2);
    expect(drawnCount(scene, "baked head")).toBe(2);
    expect(crowd.bakedBodies()).toHaveLength(1);
    expect(figures.meshes.length).toBeGreaterThan(0);
  });

  it("draws fighters the camera sees as small with their parts' simple copies, and casts their shadows with them", async () => {
    const scene = new Scene(engine);
    const files: Record<string, Uint8Array> = { [modelPath("bodies", "man")]: tinyFigure(["body", "head", "far-body"]) };
    const library = new ModelLibrary(scene, (url) => (files[url] ? Promise.resolve(files[url]) : Promise.reject(new Error("no such file"))));
    const figures = new BabylonFigures(scene, library);
    const crowd = new FighterCrowd(figures, (at) => at.x > 3);
    const fighters = [shownFighter("a", "south", { at: { x: 1, z: 1 } }), shownFighter("b", "north", { at: { x: 5, z: 5 } })];
    crowd.draw(fighters, () => FIGURE, 0);
    await crowd.settled();
    await settle();
    crowd.draw(fighters, () => FIGURE, 0.1);
    const body = crowd.bakedBodies()[0]!;
    expect(body.parts.map((part) => part.name)).toEqual(["body", "head"]);
    expect(body.parts.map((part) => part.far?.name ?? null)).toEqual(["far-body", null]);
    expect(drawnCount(scene, "baked body")).toBe(1);
    expect(drawnCount(scene, "baked far-body")).toBe(1);
    // A part with no simple copy is drawn as it is, near or far.
    expect(drawnCount(scene, "baked head")).toBe(2);
    expect(figures.meshes.map((mesh) => mesh.name)).toContain("baked far-body");
  });

  it("hangs held parts at the bones the body has, and only there, placed by their fit", async () => {
    const { scene, crowd } = await crowdWith([shownFighter("a", "south")], HOLDING);
    crowd.draw([shownFighter("a", "south")], () => HOLDING, 0.2);
    expect(drawnCount(scene, "held blade")).toBe(1);
    const raised = await crowdWith([shownFighter("a", "south")], RAISED);
    raised.crowd.draw([shownFighter("a", "south")], () => RAISED, 0.2);
    const bladeOf = (where: Scene) => (where.meshes.find((mesh) => mesh.name.includes("held blade")) as Mesh).thinInstanceGetWorldMatrices()[0]!.getTranslation();
    expect(Vector3.Distance(bladeOf(scene), bladeOf(raised.scene))).toBeCloseTo(0.5);
  });

  it("leaves out fighters with no figure, and those whose body can't be read", async () => {
    const fighters = [shownFighter("a", "south"), shownFighter("b", "north", { at: { x: 5, z: 5 } })];
    const { scene, crowd } = await crowdWith(fighters);
    crowd.draw(fighters, (fighter) => (fighter.id === "b" ? null : FIGURE), 0.2);
    expect(drawnCount(scene, "baked body")).toBe(1);
    const broken = await crowdWith(fighters, { ...FIGURE, body: modelPath("bodies", "broken") });
    expect(broken.crowd.bakedBodies()).toEqual([]);
    expect(broken.crowd.loading).toBe(false);
  });

  it("tells where a fighter stands and what it shows, for what is drawn on it", async () => {
    const { crowd } = await crowdWith([shownFighter("a", "south", { at: { x: 4, z: 6 }, facing: { x: 1, z: 0 } })]);
    const pose = crowd.poseOf("a", FIGURE)!;
    expect(pose.position.x).toBe(4);
    expect(pose.position.z).toBe(6);
    expect(pose.body).toBe(crowd.bakedBodies()[0]);
    expect(spotIn(Vector3.Zero(), pose.placement).x).toBeCloseTo(4);
    expect(crowd.poseOf("nobody", FIGURE)).toBeNull();
    expect(crowd.poseOf("a", null)).toBeNull();
  });

  it("turns fighters smoothly toward where they face, and forgets fighters gone from the board", async () => {
    const fighter = shownFighter("a", "south", { facing: { x: 0, z: 1 } });
    const { crowd } = await crowdWith([fighter]);
    const turned = { ...fighter, facing: { x: 0, z: -1 } };
    crowd.draw([turned], () => FIGURE, 0.15);
    const halfway = crowd.poseOf("a", FIGURE)!.turn;
    expect(Math.abs(halfway)).toBeGreaterThan(0);
    expect(Math.abs(halfway)).toBeLessThan(Math.PI);
    crowd.draw([turned], () => FIGURE, 5);
    expect(Math.abs(crowd.poseOf("a", FIGURE)!.turn)).toBeCloseTo(Math.PI);
    crowd.draw([], () => FIGURE, 5.1);
    expect(crowd.poseOf("a", FIGURE)).toBeNull();
  });

  it("has no two of a band breathe together, nor one always as much ahead of the other", async () => {
    const pair = [shownFighter("mob-f1", "south"), shownFighter("mob-f2", "south", { at: { x: 5, z: 5 } })];
    const { crowd } = await crowdWith(pair);
    const { start, end } = crowd.bakedBodies()[0]!.clips.get("idle")!;
    const apartAt = (time: number) => {
      crowd.draw(pair, () => FIGURE, time);
      const [one, other] = pair.map(({ id }) => crowd.poseOf(id, FIGURE)!.row) as [number, number];
      const apart = Math.abs(one - other);
      return Math.min(apart, end - start - apart);
    };
    const atFirst = apartAt(0.2);
    expect(atFirst).toBeGreaterThan((end - start) / 10);
    expect(Math.abs(apartAt(5.2) - atFirst)).toBeGreaterThan(1);
  });

  it("stands a fighter as at the start of its breath once it has done what it did", async () => {
    const walking = shownFighter("a", "south", { activity: "walking" });
    const { crowd } = await crowdWith([walking]);
    crowd.draw([{ ...walking, activity: "idle" }], () => FIGURE, 7.3);
    expect(crowd.poseOf("a", FIGURE)!.row).toBe(crowd.bakedBodies()[0]!.clips.get("idle")!.start);
  });

  it("plays a fallen fighter's clip once and holds its last frame", async () => {
    const fallen = shownFighter("a", "south", { activity: "down" });
    const { crowd } = await crowdWith([fallen]);
    crowd.draw([fallen], () => FIGURE, 30);
    const held = crowd.poseOf("a", FIGURE)!.row;
    crowd.draw([fallen], () => FIGURE, 31.3);
    expect(crowd.poseOf("a", FIGURE)!.row).toBe(held);
    crowd.dispose();
  });

  describe("lays two who die on one spot", () => {
    const standing = [shownFighter("mob-f1", "south"), shownFighter("mob-f2", "south", { at: { x: 5, z: 5 } })];
    const lying = standing.map((fighter) => ({ ...fighter, at: { x: 10, z: 10 }, activity: "down" as const }));
    const order = { fallen: lying.toReversed() };
    /** Which clip each of them shows, on which of its rows and how it is turned. */
    const shown = (crowd: FighterCrowd) => lying.map(({ id }) => {
      const { row, turn, body } = crowd.poseOf(id, FALLING)!;
      const [clip, { start, end }] = [...body.clips].find(([, rows]) => row >= rows.start && row <= rows.end)!;
      return { clip, isOver: row === end, isStarting: row === start, turn };
    });

    it("in two ways, each going down from its first moment to its last", async () => {
      const { crowd } = await crowdWith(standing, FALLING);
      crowd.draw(lying, () => FALLING, 10, order);
      expect(shown(crowd).every(({ isStarting }) => isStarting)).toBe(true);
      crowd.draw(lying, () => FALLING, 30, order);
      const [one, other] = shown(crowd);
      expect([one!.isOver, other!.isOver]).toEqual([true, true]);
      expect(one!.clip).not.toBe(other!.clip);
      expect(one!.turn).not.toBeCloseTo(0);
    });

    it("the same way in a crowd made anew, where they lie already and don't fall again", async () => {
      const { crowd } = await crowdWith(standing, FALLING);
      crowd.draw(lying, () => FALLING, 10, order);
      crowd.draw(lying, () => FALLING, 30, order);
      const scene = new Scene(engine);
      const anew = new FighterCrowd(new BabylonFigures(scene, new ModelLibrary(scene, read)));
      for (const time of [40, 40.1]) {
        anew.draw(lying, () => FALLING, time, order);
        await anew.settled();
      }
      expect(shown(anew)).toEqual(shown(crowd));
    });

    it("and stands them up again when their deaths are gone back on", async () => {
      const { crowd } = await crowdWith(standing, FALLING);
      crowd.draw(lying, () => FALLING, 10, order);
      crowd.draw(lying, () => FALLING, 30, order);
      crowd.draw(standing, () => FALLING, 30.1);
      expect(shown(crowd).map(({ clip }) => clip)).toEqual(["idle", "idle"]);
      expect(crowd.poseOf("mob-f1", FALLING)!.turn).toBeCloseTo(0);
    });
  });

  describe("shows a fighter whom a blow wounds", () => {
    /** Longer than a tiny figure's clip, in seconds. */
    const LONG = 1.5;
    const standing = shownFighter("a", "south");

    /** A crowd of that one fighter, which `shows` the clip it plays after a moment more, doing what it is given to do. */
    async function struckCrowd(figure: FighterFigure = REELING) {
      const { crowd } = await crowdWith([standing], figure);
      let time = 0.1;
      const shows = (seconds: number, fighter: FighterShown = standing) => {
        time += seconds;
        crowd.draw([fighter], () => figure, time);
        const { row, body } = crowd.poseOf("a", figure)!;
        return [...body.clips].find(([, clip]) => row >= clip.start && row <= clip.end)?.[0];
      };
      expect(shows(STEP)).toBe("idle");
      return { crowd, shows };
    }

    it("reeling from it once, then standing as before", async () => {
      const { crowd, shows } = await struckCrowd();
      crowd.announce(blowAt(2));
      expect(shows(STEP)).toBe("hit");
      expect(shows(STEP)).toBe("hit");
      shows(LONG);
      for (let passed = 0; passed < LONG; passed += 10 * STEP) expect(shows(10 * STEP)).toBe("idle");
    });

    it("reeling anew from the next blow", async () => {
      const { crowd, shows } = await struckCrowd();
      const { start } = crowd.bakedBodies()[0]!.clips.get("hit")!;
      crowd.announce(blowAt(2));
      shows(STEP);
      shows(LONG / 3);
      expect(crowd.poseOf("a", REELING)!.row).toBeGreaterThan(start);
      crowd.announce(blowAt(1));
      shows(STEP);
      expect(crowd.poseOf("a", REELING)!.row).toBe(start);
    });

    it("reeling when it runs into something or somebody into it, though not from losing blood, and on the way back a blow sends it", async () => {
      const hurt = (crashes: boolean) => ({ type: "hurt", fighterId: "a", byId: "b", wounds: 2, crashes }) as const;
      const { crowd, shows } = await struckCrowd();
      crowd.announce(hurt(false));
      expect(shows(STEP)).toBe("idle");
      crowd.announce(hurt(true));
      expect(shows(STEP)).toBe("hit");
      shows(LONG);
      expect(shows(STEP, { ...standing, activity: "reeling" })).toBe("hit");
    });

    it("standing still when it is missed", async () => {
      const { crowd, shows } = await struckCrowd();
      crowd.announce(blowAt(0));
      expect(shows(STEP)).toBe("idle");
    });

    it("standing still once the blow is taken back", async () => {
      const { crowd, shows } = await struckCrowd();
      crowd.announce(blowAt(2));
      expect(shows(STEP)).toBe("hit");
      crowd.announce({ type: "wentBack" });
      expect(shows(STEP)).toBe("idle");
    });

    it("falling when it kills, and walking when it has somewhere to go, with no reeling afterwards", async () => {
      for (const [activity, clip] of [["down", "death"], ["walking", "walk"]] as const) {
        const { crowd, shows } = await struckCrowd();
        crowd.announce(blowAt(2));
        expect(shows(STEP, { ...standing, activity })).toBe(clip);
        expect(shows(STEP)).toBe("idle");
      }
    });

    it("loading once they do, and not before, where that is left for later", async () => {
      const { shows } = await struckCrowd();
      const unloaded = { ...standing, isUnloaded: true };
      for (let passed = 0; passed < LONG; passed += 10 * STEP) expect(shows(10 * STEP, unloaded)).toBe("idle");
      expect(shows(STEP)).toBe("reload");
      shows(LONG);
      expect(shows(STEP)).toBe("idle");
    });

    it("standing still when its body has no such clip", async () => {
      const { crowd, shows } = await struckCrowd(FIGURE);
      crowd.announce(blowAt(2));
      expect(shows(STEP)).toBe("idle");
    });
  });
});

describe("instance batches", () => {
  it("grow to hold as many instances as are added, and hide when empty", () => {
    const scene = new Scene(engine);
    const batch = new InstanceBatch(new Mesh("thing", scene), { colours: true, settings: true });
    batch.begin();
    for (let index = 0; index < 20; index += 1) batch.add(Matrix.Translation(index, 0, 0), Color3.Red(), [0, 1, 0, 30]);
    batch.finish();
    expect(batch.mesh.thinInstanceCount).toBe(20);
    expect(batch.mesh.isVisible).toBe(true);
    batch.begin();
    batch.finish();
    expect(batch.mesh.isVisible).toBe(false);
  });
});

describe("the mood", () => {
  it("makes a darker board's light dimmer and its fog thicker", () => {
    const scene = new Scene(engine);
    const sky = new HemisphericLight("sky", engineVector(Vector3.Up()), scene);
    const moon = new DirectionalLight("moon", engineVector(new Vector3(0, -1, 0)), scene);
    applyMood(scene, sky, moon, { sky: "#202020", fog: "#303030", darkness: 10 });
    const [bright, fog] = [sky.intensity, scene.fogDensity];
    applyMood(scene, sky, moon, { sky: "#202020", fog: "#303030", darkness: 150 });
    expect(sky.intensity).toBeLessThan(bright);
    expect(scene.fogDensity).toBeGreaterThan(fog);
  });
});

describe("the battle stage", () => {
  const WIDTH = 800;
  const HEIGHT = 600;
  const DARK = { sky: "#102030", fog: "#203040", darkness: 90 };
  const STATE: FieldPicture = fieldOf([shownFighter("a", "south", { at: { x: 8, z: 4 } }), shownFighter("b", "north", { at: { x: 12, z: 16 } }), shownFighter("c", "north", { at: { x: 12, z: 14 }, activity: "down" })]);
  const frame = (field: FieldPicture = STATE) => ({ field: { ...field, active: new Set(["a"]) }, props: [propOf("crate")], figureOf: () => FIGURE });

  /** Draws frames until everything has loaded: a body's held parts load once the body has. */
  async function drawUntilReady(stage: BattleStage, field: FieldPicture = STATE) {
    for (let tries = 0; tries < 5 && !stage.isReady; tries += 1) {
      await stage.ready;
      await stage.crowd.settled();
      await settle();
      stage.draw(frame(field));
    }
  }

  let board: SmoothBoard;
  const newStage = (readModel = read) => new BattleStage(board = new SmoothBoard(engine, { read: readModel }, { surfaces: (scene) => new FlatSurfaces(scene), ground, atmosphere: stillAir }), modelUrl);

  async function readyStage() {
    const stage = newStage();
    stage.draw(frame());
    expect(stage.isReady).toBe(false);
    await drawUntilReady(stage);
    stage.render();
    return stage;
  }

  it("has those expected ready before they come, the picture whole meanwhile and when they do", async () => {
    const stage = await readyStage();
    // The first pictures wait for their shaders.
    for (let frames = 0; frames < 20 && !stage.isReady; frames += 1) {
      await settle();
      stage.render();
    }
    const broken: FighterFigure = { ...FIGURE, body: modelPath("bodies", "broken") };
    stage.expect([FIGURE, REELING, broken]);
    expect(stage.isExpecting).toBe(true);
    for (let frames = 0; frames < 100 && stage.isExpecting; frames += 1) {
      stage.draw(frame());
      stage.render();
      expect(stage.isReady).toBe(true);
      await settle();
    }
    expect(stage.isExpecting).toBe(false);
    expect(stage.crowd.bakedBodies()).toHaveLength(2);
    stage.draw({ ...frame(), figureOf: (fighter) => (fighter.id === "b" ? REELING : FIGURE) });
    expect(stage.isReady).toBe(true);
    expect(stage.crowd.poseOf("b", REELING)).not.toBeNull();
    stage.dispose();
  });

  it("lights the ground at the feet of everybody still standing", async () => {
    const stage = await readyStage();
    expect(drawnCount(board.scene, "foot light")).toBe(2);
    stage.dispose();
  });

  it("shows blood where a blow wounds, flying and then lying on the ground, and none for a miss", async () => {
    const stage = await readyStage();
    const drawn = (name: string) => drawnCount(board.scene, name);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 0, isCritical: false });
    stage.draw(frame());
    expect(drawn("blood drops")).toBe(0);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 2, isCritical: false });
    engine.getDeltaTime = () => 1000 * STEP;
    stage.draw(frame());
    const spilled = drawn("blood drops");
    expect(spilled).toBeGreaterThan(0);
    expect(drawn("blood spots")).toBe(0);
    for (let passed = 0; passed < 3; passed += STEP) stage.draw(frame());
    expect(drawn("blood drops")).toBe(0);
    expect(drawn("blood spots")).toBe(spilled);
    stage.dispose();
  });

  it("tells the fighters what happens to them", async () => {
    const stage = await readyStage();
    const told = vi.spyOn(stage.crowd, "announce");
    stage.announce(blowAt(2));
    expect(told).toHaveBeenCalledWith(blowAt(2));
    stage.dispose();
  });

  it("is ready once the board is drawn and every model has loaded", async () => {
    const stage = await readyStage();
    expect(stage.isReady).toBe(true);
    // Aimed at the middle of the board.
    expect(board.camera.target.x).toBe(10);
    stage.dispose();
  });

  it("picks the fighter nearest a click, else the spot on the board, else nothing", async () => {
    const stage = await readyStage();
    const [a, b] = stage.screenSpots([STATE.fighters[0]!, STATE.fighters[1]!], WIDTH, HEIGHT);
    expect(a!.y).toBeGreaterThan(b!.y);
    // A click on the fighter's body, somewhere below its head.
    const below = [0, 15, 30, 45, 60].map((down) => stage.pick(a!.x, a!.y + down, WIDTH, HEIGHT, STATE.fighters));
    expect(below).toContainEqual({ fighterId: "a" });
    const ground = stage.pick(WIDTH / 2, HEIGHT / 2 + 100, WIDTH, HEIGHT, STATE.fighters);
    expect(ground && "ground" in ground && ground.ground.x).toBeCloseTo(10, 0);
    expect(stage.pick(WIDTH / 2, 0, WIDTH, HEIGHT, STATE.fighters)).toBeNull();
    stage.dispose();
  });

  it("picks what lies there to be taken up anywhere it is seen, over the ground behind it too, until somebody has it", async () => {
    const stage = await readyStage();
    const BOX = propOf("box", { width: 0.6, depth: 0.6, height: 1.2 });
    const at = { x: 10, z: 9 };
    const pickedAmong = (things: FieldPicture["things"]) => {
      stage.draw({ ...frame(fieldOf(STATE.fighters, { things })), props: [BOX] });
      const [middle] = stage.screenSpots([{ id: "box", at }], WIDTH, HEIGHT, "chest");
      return stage.pick(middle!.x, middle!.y, WIDTH, HEIGHT, STATE.fighters);
    };
    expect(pickedAmong([{ propId: "box", at }])).toEqual({ ground: at });
    const behind = pickedAmong([]);
    expect(behind && "ground" in behind && behind.ground.z).toBeGreaterThan(at.z + 0.3);
    stage.dispose();
  });

  it("knows where all of a fighter is seen, for the light on them, and nothing of one who isn't there", async () => {
    const stage = await readyStage();
    const [head] = stage.screenSpots([STATE.fighters[0]!], WIDTH, HEIGHT);
    const spots = stage.spotsOver("a", WIDTH, HEIGHT);
    expect(spots.length).toBeGreaterThan(2);
    for (const { x, y } of spots) expect(Math.hypot(x - head!.x, y - head!.y)).toBeLessThan(HEIGHT / 4);
    expect(stage.spotsOver("nobody", WIDTH, HEIGHT)).toEqual([]);
    stage.dispose();
  });

  it("pans its aim across the board, never off it", async () => {
    const stage = await readyStage();
    stage.pan(0, 3);
    expect(board.camera.target.z).toBeGreaterThan(10);
    stage.pan(100, 0);
    stage.draw(frame());
    expect(board.camera.target.x).toBeLessThanOrEqual(STATE.board.width);
    expect(board.camera.target.x).toBeGreaterThan(10);
    stage.dispose();
  });

  it("turns round its aim and zooms, never nearer or farther than its limits", async () => {
    const stage = await readyStage();
    const { alpha, radius } = board.camera;
    stage.turn(0.5);
    expect(board.camera.alpha).toBeCloseTo(alpha + 0.5);
    stage.zoom(0.5);
    expect(board.camera.radius).toBeLessThan(radius);
    stage.zoom(100);
    expect(stage.sight?.metresHigh).toBe(LEAST_HIGH);
    stage.zoom(-100);
    expect(stage.sight?.metresHigh).toBe(mostHigh(STATE.board));
    expect(board.camera.radius).toBeGreaterThan(radius);
    stage.dispose();
  });

  it("draws nobody before the first board is there, though their models are, and everybody once it is", async () => {
    let boardArrives = () => {};
    const arrived = new Promise<void>((resolve) => {
      boardArrives = resolve;
    });
    const late = (url: string) => (url === modelPath("props", "house") ? arrived.then(() => read(url)) : read(url));
    const stage = newStage(late);
    const state = { ...STATE, board: shownBoard({ pieces: [{ propId: "house", at: { x: 3, z: 10 }, turn: 1 as const }] }) };
    const shown = { ...frame(state), props: [propOf("house", { width: HOUSE_WIDTH })] };
    for (let frames = 0; frames < 100 && (frames === 0 || stage.crowd.loading); frames += 1) {
      stage.draw(shown);
      await settle();
    }
    stage.draw(shown);
    expect(stage.crowd.loading).toBe(false);
    expect(["baked body", "foot light"].map((name) => drawnCount(board.scene, name))).toEqual([0, 0]);
    boardArrives();
    await stage.ready;
    stage.draw(shown);
    expect(["baked body", "foot light"].map((name) => drawnCount(board.scene, name))).toEqual([3, 2]);
    stage.dispose();
  });

  it("shows a new board when the battle has one", async () => {
    const stage = await readyStage();
    const wider = { ...STATE, board: shownBoard({ width: 40 }) };
    stage.draw(frame(wider));
    expect(stage.isReady).toBe(false);
    await drawUntilReady(stage, wider);
    expect(stage.isReady).toBe(true);
    expect(board.camera.target.x).toBe(20);
    stage.dispose();
  });

  it("finds the spot on the board under a click, and none past its edge", async () => {
    const stage = await readyStage();
    expect(stage.groundPoint(WIDTH / 2, HEIGHT / 2 + 100, WIDTH, HEIGHT)?.x).toBeCloseTo(10, 0);
    expect(stage.groundPoint(WIDTH / 2, 0, WIDTH, HEIGHT)).toBeNull();
    stage.dispose();
  });

  it("is lit as each board says, looked at as before while the terrain stays the same, and afresh on another", async () => {
    const stage = await readyStage();
    const opening = board.camera.alpha;
    stage.turn(0.5);
    const withCrate = { ...STATE, board: { ...STATE.board, mood: DARK, pieces: [{ propId: "crate", at: { x: 5, z: 10 }, turn: 0 as const }] } };
    const fog = board.scene.fogDensity;
    stage.draw(frame(withCrate));
    await drawUntilReady(stage, withCrate);
    expect(board.scene.fogDensity).toBeGreaterThan(fog);
    expect(board.camera.alpha).toBeCloseTo(opening + 0.5);
    const cave = { ...STATE, board: shownBoard({ terrainId: "cave", mood: DARK }) };
    stage.draw(frame(cave));
    await drawUntilReady(stage, cave);
    expect(board.camera.alpha).toBe(opening);
    stage.dispose();
  });
});
