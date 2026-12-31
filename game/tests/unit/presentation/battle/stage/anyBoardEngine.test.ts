import { describe, expect, it } from "vitest";
import type { FighterShown } from "../../../../../src/application/view/battle/battlePicture";
import type { BoardPicture } from "../../../../../src/application/view/battle/boardPicture";
import type { Sight } from "../../../../../src/presentation/battle/boardSight";
import { SightKeeper } from "../../../../../src/presentation/battle/boardSight";
import type { StageFrame } from "../../../../../src/presentation/battle/boardStage";
import type { FighterFigure } from "../../../../../src/presentation/battle/fighterFigure";
import { BattleStage } from "../../../../../src/presentation/battle/stage/battleStage";
import { propOf } from "../../../support/battleFixtures";
import { fieldOf, shownBoard, shownFighter } from "../../../support/battleShown";
import { WrittenBoard } from "../../../support/writtenBoard";

const WIDTH = 800;
const HEIGHT = 600;
const FIGURE: FighterFigure = { body: "/man.glb", show: ["body"], tints: {}, held: [] };
const HOUSE = propOf("house", { width: 6, depth: 4, height: 5 }, { kind: "building" });
const LAMP = propOf("lamp", { height: 3 }, { kind: "light", glow: "#ffcc66" });
const BOARD = shownBoard({ pieces: [{ propId: "house", at: { x: 5, z: 12 }, turn: 0 }, { propId: "house", at: { x: 15, z: 12 }, turn: 1 }, { propId: "lamp", at: { x: 10, z: 8 }, turn: 0 }] });
const PEOPLE = [shownFighter("a", "south", { at: { x: 8, z: 4 } }), shownFighter("b", "north", { at: { x: 12, z: 16 } })];

const frameOf = (fighters: readonly FighterShown[] = PEOPLE, board: BoardPicture = BOARD): StageFrame => ({ field: fieldOf(fighters, { board }), props: [HOUSE, LAMP], figureOf: () => FIGURE });
const modelUrl = (_collection: string, id: string) => (id === "house" ? "/house.glb" : null);
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Draws until everything there is to load has. */
async function show(stage: BattleStage, frame = frameOf()): Promise<void> {
  for (let frames = 0; frames < 10; frames += 1) {
    stage.draw(frame);
    stage.render();
    await settle();
  }
}

describe("a battle on an engine that isn't Babylon", () => {
  it("has its scenery put up in every place, its ground laid and its lamps lit, and only then its fighters", async () => {
    let arrive = () => {};
    const engine = new WrittenBoard(new Promise((resolve) => (arrive = resolve)));
    const stage = new BattleStage(engine, modelUrl);
    await show(stage);
    expect([engine.standing.size, engine.figures.shown.length, stage.isReady]).toEqual([0, 0, false]);
    expect(new Set(engine.told)).toEqual(new Set([`light ${BOARD.terrainId}`, "render"]));
    arrive();
    await show(stage);
    expect([...engine.standing].map(({ id, url, places }) => [id, url, places.length])).toEqual([["house", "/house.glb", 2], ["lamp", null, 1]]);
    expect(engine.told.filter((what) => what !== "render")).toEqual([`light ${BOARD.terrainId}`, `lay ${BOARD.terrainId}`, "kindle"]);
    expect(engine.glowing.map(({ prop }) => prop.id)).toEqual(["lamp"]);
    expect(engine.figures.shown.filter(({ part }) => part === "/man.glb").map(({ at }) => [at.x, at.z])).toEqual([[8, 4], [12, 16]]);
    expect(engine.moment?.feet).toHaveLength(2);
    expect(stage.isReady).toBe(true);
  });

  it("is ready only once the engine has all of it in its picture", async () => {
    const engine = new WrittenBoard();
    const stage = new BattleStage(engine, modelUrl);
    engine.whole = false;
    await show(stage);
    expect(stage.isReady).toBe(false);
    engine.whole = true;
    await show(stage);
    expect(stage.isReady).toBe(true);
  });

  it("finds whoever a click lands on, or else the ground, wherever its viewer looks from", async () => {
    const engine = new WrittenBoard();
    const stage = new BattleStage(engine, modelUrl);
    await show(stage);
    for (const aim of [{ x: 10, z: 10 }, { x: 4, z: 6 }]) {
      stage.lookFrom({ ...stage.sight!, aim });
      const [a] = stage.screenSpots([PEOPLE[0]!], WIDTH, HEIGHT);
      expect(stage.pick(a!.x, a!.y, WIDTH, HEIGHT, PEOPLE)).toEqual({ fighterId: "a" });
      const [free] = stage.screenSpots([{ id: "free", at: { x: 3, z: 3 } }], WIDTH, HEIGHT);
      const found = stage.groundPoint(free!.x, free!.y, WIDTH, HEIGHT);
      expect([found?.x, found?.z].map((metres) => Math.round((metres ?? NaN) * 100) / 100)).toEqual([3, 3]);
    }
    const [off] = stage.screenSpots([{ id: "off", at: { x: -1, z: 3 } }], WIDTH, HEIGHT);
    expect(stage.groundPoint(off!.x, off!.y, WIDTH, HEIGHT)).toBeNull();
    expect(stage.groundAt(off!.x, off!.y, WIDTH, HEIGHT)?.x).toBeCloseTo(-1);
  });

  it("spills blood where a blow wounds, whatever draws it, and takes it away when the battle goes back", async () => {
    const engine = new WrittenBoard();
    const stage = new BattleStage(engine, modelUrl);
    await show(stage);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 2, isCritical: false });
    stage.draw(frameOf());
    expect(engine.moment?.blood.flying.length).toBeGreaterThan(0);
    stage.announce({ type: "wentBack" });
    stage.draw(frameOf());
    expect(engine.moment?.blood).toEqual({ flying: [], lying: [] });
  });

  it("stands still, blood in the air and all, for as long as the battle does", async () => {
    const engine = new WrittenBoard();
    const stage = new BattleStage(engine, modelUrl);
    await show(stage);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 2, isCritical: false });
    stage.draw(frameOf());
    const inTheAir = engine.moment?.blood.flying;
    stage.draw({ ...frameOf(), stoodStill: engine.sinceLast });
    expect(engine.moment?.seconds).toBe(0);
    expect(engine.moment?.blood.flying).toEqual(inTheAir);
    stage.draw(frameOf());
    expect(engine.moment?.blood.flying).not.toEqual(inTheAir);
  });

  it("has lamps light whoever is near them, and those who walk through blood leave prints", async () => {
    const engine = new WrittenBoard();
    const stage = new BattleStage(engine, modelUrl);
    const [, b] = PEOPLE;
    const walker = (x: number, z: number) => frameOf([shownFighter("a", "south", { at: { x, z } }), b!]);
    await show(stage, walker(12, 13));
    expect(engine.moment?.lit).toEqual([]);
    stage.draw(walker(11, 8));
    expect(engine.moment?.lit).toHaveLength(1);
    stage.announce({ type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 5, isCritical: true });
    for (let frames = 0; frames < 120; frames += 1) stage.draw(walker(12, 13));
    const spilled = engine.moment!.blood.lying.length;
    expect(spilled).toBeGreaterThan(0);
    for (let z = 13; z < 19; z += 0.05) stage.draw(walker(12, z));
    expect(engine.moment!.blood.lying.length).toBeGreaterThan(spilled);
    stage.announce({ type: "wentBack" });
    stage.draw(walker(12, 19));
    expect(engine.moment?.blood).toEqual({ flying: [], lying: [] });
  });

  it("opens as the engine has it, as it was left where that is kept, and all is gone with it", async () => {
    const sights = new SightKeeper();
    const engine = new WrittenBoard();
    const stage = new BattleStage(engine, modelUrl, sights);
    expect(stage.sight).toBeNull();
    stage.draw(frameOf());
    expect(engine.sight).toEqual(engine.opening(BOARD));
    await show(stage);
    const left: Sight = { aim: { x: 7, z: 9 }, yaw: 0.5, pitch: 0.6, metresHigh: 12 };
    stage.lookFrom(left);
    expect(engine.sight).toEqual(left);
    stage.dispose();
    expect([engine.standing.size, engine.told.at(-1)]).toEqual([0, "gone"]);
    const again = new WrittenBoard();
    new BattleStage(again, modelUrl, sights).draw(frameOf());
    expect(again.sight).toEqual(left);
  });
});
