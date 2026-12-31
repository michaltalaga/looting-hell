import { describe, expect, it } from "vitest";
import type { FighterShown } from "../../../../src/application/view/battle/battlePicture";
import type { BattleMoment } from "../../../../src/application/view/battle/battleToShow";
import { covers } from "../../../../src/domain/battle/footprint";
import type { Level } from "../../../../src/domain/battle/storeys";
import { STOREY } from "../../../../src/domain/battle/storeys";
import { Spatter } from "../../../../src/presentation/battle/blood/spatter";
import type { Spill } from "../../../../src/presentation/battle/blood/spill";
import { spillOf } from "../../../../src/presentation/battle/blood/spill";
import type { StageFrame } from "../../../../src/presentation/battle/boardStage";
import type { FighterFigure, Spillage } from "../../../../src/presentation/battle/fighterFigure";
import { BLOOD } from "../../../../src/presentation/battle/fighterFigure";
import { fieldOf, shownBoard, shownFighter } from "../../support/battleShown";
import { housed, TALL_HOUSE } from "../../support/houses";

const FRAME = 1 / 60;
const TALL = 1.8;
const BOARD = shownBoard();
const FIGURE: FighterFigure = { body: "man", show: [], tints: {}, held: [] };
const DRY: Spillage = { colour: "#ffffff", wet: false };

describe("what an event spills", () => {
  const striker = shownFighter("a", "south", { at: { x: 10, z: 8 } });
  const hurt = shownFighter("b", "north", { at: { x: 10, z: 10 }, facing: { x: 0, z: -1 } });
  const frameOf = (fighters: readonly FighterShown[], figure: FighterFigure | null = FIGURE): StageFrame => ({ field: fieldOf(fighters), props: [], figureOf: () => figure });
  const wounded: BattleMoment = { type: "blowLanded", attackerId: "a", defenderId: "b", wounds: 3, isCritical: false };
  const tall = () => TALL;

  it("is blood, from the body of the one wounded, the way the blow went", () => {
    const spill = spillOf(wounded, frameOf([striker, hurt]), tall)!;
    expect(spill).toMatchObject({ from: { x: 10, z: 10 }, away: { x: 0, z: 1 }, wounds: 3, of: BLOOD });
    expect(spill.from.y).toBeGreaterThan(TALL / 3);
    expect(spill.from.y).toBeLessThan(TALL);
  });

  it("comes from as high as the one wounded stands", () => {
    const upstairs = { ...hurt, at: { ...hurt.at, y: STOREY } };
    expect(spillOf(wounded, frameOf([striker, upstairs]), tall)!.from.y).toBeCloseTo(spillOf(wounded, frameOf([striker, hurt]), tall)!.from.y + STOREY);
  });

  it("is what the figure is made of, where that isn't flesh", () => {
    expect(spillOf(wounded, frameOf([striker, hurt], { ...FIGURE, spills: DRY }), tall)?.of).toBe(DRY);
  });

  it("goes out behind the one wounded when who struck is out of sight", () => {
    const { away } = spillOf(wounded, frameOf([hurt]), tall)!;
    expect(away.x).toBeCloseTo(0);
    expect(away.z).toBeCloseTo(1);
  });

  it("is the same for whoever bleeds or runs into something, away from who brought it about", () => {
    const loses: BattleMoment = { type: "hurt", fighterId: "b", byId: "a", wounds: 2, crashes: false };
    expect(spillOf(loses, frameOf([striker, hurt]), tall)).toEqual({ ...spillOf(wounded, frameOf([striker, hurt]), tall)!, wounds: 2 });
  });

  it("is nothing for a blow that takes no wounds, for anything else, and for a fighter who isn't drawn", () => {
    const frame = frameOf([striker, hurt]);
    expect(spillOf({ ...wounded, wounds: 0 }, frame, tall)).toBeNull();
    expect(spillOf({ type: "fighterDown", fighterId: "b", at: hurt.at }, frame, tall)).toBeNull();
    expect(spillOf(wounded, frameOf([striker]), tall)).toBeNull();
    expect(spillOf(wounded, frameOf([striker, hurt], null), tall)).toBeNull();
    expect(spillOf(wounded, frame, () => null)).toBeNull();
  });
});

describe("the spatter", () => {
  const spillFrom = (more: Partial<Spill> = {}): Spill => ({ from: { x: 10, y: 1, z: 10 }, away: { x: 0, z: 1 }, wounds: 3, of: BLOOD, ...more });
  const spattered = (...spills: readonly Spill[]) => {
    const spatter = new Spatter();
    spatter.step(FRAME, BOARD);
    for (const spill of spills) spatter.spill(spill);
    return spatter;
  };
  /** Lets all of it come down. */
  const settled = (spatter: Spatter, board = BOARD) => {
    for (let frame = 0; frame < 300 && spatter.flying.length > 0; frame += 1) spatter.step(FRAME, board);
    return spatter;
  };

  it("flies the way the blow went, comes down, and stays lying there", () => {
    const spatter = spattered(spillFrom());
    const drops = spatter.flying.length;
    expect(drops).toBeGreaterThan(0);
    expect(spatter.lying).toHaveLength(0);
    settled(spatter);
    expect(spatter.flying).toHaveLength(0);
    expect(spatter.lying).toHaveLength(drops);
    const ahead = spatter.lying.map(({ z }) => z - 10);
    expect(ahead.reduce((sum, each) => sum + each, 0) / drops).toBeGreaterThan(0.5);
    // Spread to both sides, not in one line.
    expect(Math.min(...spatter.lying.map(({ x }) => x))).toBeLessThan(9.9);
    expect(Math.max(...spatter.lying.map(({ x }) => x))).toBeGreaterThan(10.1);
    spatter.step(FRAME, BOARD);
    expect(spatter.lying).toHaveLength(drops);
  });

  it("is more for a worse wound, up to a point, and the same each time", () => {
    const count = (wounds: number) => spattered(spillFrom({ wounds })).flying.length;
    expect(count(8)).toBeGreaterThan(count(2));
    expect(count(1000)).toBe(count(2000));
    expect(settled(spattered(spillFrom())).lying).toEqual(settled(spattered(spillFrom())).lying);
  });

  it("splashes where it is wet, and lies as it was where it is dry", () => {
    const widest = (of: Spillage) => Math.max(...settled(spattered(spillFrom({ of }))).lying.map(({ width }) => width));
    expect(widest(BLOOD)).toBeGreaterThan(widest(DRY) * 2);
  });

  it("goes no further than a house's wall, but out by its doorway", () => {
    const { shown: board, at } = housed();
    const spilled = (spot: { x: number; z: number }, away: { x: number; z: number }) => {
      const spatter = new Spatter();
      spatter.step(FRAME, board);
      spatter.spill(spillFrom({ from: { ...spot, y: 1 }, away, wounds: 1000 }));
      return settled(spatter, board).lying;
    };
    const [besideTheWall, wall] = [at(0.5, 2), at(0, 2.5).z];
    const stopped = spilled(besideTheWall, { x: 0, z: 1 });
    expect(stopped.length).toBeGreaterThan(0);
    expect(stopped.filter(({ z }) => z > wall)).toEqual([]);
    // Those it stopped lie at its foot.
    expect(stopped.filter(({ z }) => z > wall - 0.2).length).toBeGreaterThan(stopped.length / 4);
    expect(spilled(at(2.5, 0), { x: 1, z: 0 }).some(({ x }) => x > at(3.5, 0).x)).toBe(true);
  });

  it("lies on the floor of the storey it was spilt on, and none of it on another but down the stairs", () => {
    const { shown: board, at } = housed({}, TALL_HOUSE);
    const heights = (level: Level) => {
      const spatter = new Spatter();
      spatter.step(FRAME, board);
      spatter.spill(spillFrom({ from: { ...at(0.5, 0), y: level * STOREY + 1 }, away: { x: 1, z: 0 }, wounds: 1000 }));
      return new Set(settled(spatter, board).lying.filter(({ x, z }) => !board.stairs.some((flight) => covers(flight, { x, z }))).map(({ y }) => y));
    };
    for (const level of [1, 0, -1]) expect(heights(level)).toEqual(new Set([level * STOREY]));
  });

  it("falls past the board's edge without a trace, and is gone with the board", () => {
    expect(settled(spattered(spillFrom({ from: { x: 10, y: 1, z: 30 } }))).lying).toHaveLength(0);
    const spatter = settled(spattered(spillFrom()));
    spatter.spill(spillFrom());
    spatter.step(FRAME, shownBoard());
    expect(spatter.lying).toHaveLength(0);
    expect(spatter.flying).toHaveLength(0);
  });

  it("is all gone once the battle goes back to before it, flying or lying", () => {
    const spatter = settled(spattered(spillFrom()));
    spatter.spill(spillFrom());
    spatter.clean();
    expect([...spatter.lying, ...spatter.flying]).toEqual([]);
    spatter.spill(spillFrom());
    expect(settled(spatter).lying.length).toBeGreaterThan(0);
  });

  it("never piles up without end: the oldest spots go first", () => {
    const old = { ...DRY, colour: "#000000" };
    const spatter = settled(spattered(spillFrom({ of: old })));
    const lyingAfter = (blows: number) => {
      for (let blow = 0; blow < blows; blow += 1) spatter.spill(spillFrom({ wounds: 1000 }));
      return settled(spatter).lying;
    };
    const many = lyingAfter(20);
    expect(many.some(({ of }) => of === old)).toBe(false);
    expect(lyingAfter(20)).toHaveLength(many.length);
  });
});
