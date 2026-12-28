import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";
import { readChange } from "../../../balance/changes/change.ts";
import { crewOf } from "../../../balance/crew/crew.ts";
import type { BattleMemory, Fought } from "../../../balance/memory/battleMemory.ts";
import { battlesInFile } from "../../../balance/memory/battlesInFile.ts";
import { remembering } from "../../../balance/memory/remembering.ts";
import { jobPlayer } from "../../../balance/play/playJob.ts";
import { studyBand } from "../../../balance/studies/studyBand.ts";
import type { BattleReadyRoster } from "../../../src/domain/contracts/battleReadyRoster";
import type { BattleReportSource } from "../../../src/domain/ports/battleReportSource";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { SimulatedBattle } from "../../../src/infrastructure/battle/simulatedBattle";
import { context } from "../support/fixtures";
import { worldFoughtBy } from "./quickWorld.ts";

/** A memory for as long as the test lasts. */
function inMind(): BattleMemory {
  const battles = new Map<string, Fought>();
  return { recall: async (name) => battles.get(name) ?? null, keep: async (name, fought) => void battles.set(name, fought) };
}

/** The game with the quick engine, which counts the battles it fights. */
function counted() {
  let fought = 0;
  const world = worldFoughtBy((theme, random): BattleReportSource => {
    const engine = new SimulatedBattle(theme, random);
    return {
      fight(roster, encounter) {
        fought += 1;
        return engine.fight(roster, encounter);
      },
    };
  });
  return {
    world,
    foughtBy: async (play: () => Promise<unknown>) => {
      fought = 0;
      await play();
      return fought;
    },
  };
}

const [band] = context().theme.warbandTypes;
if (!band) throw new Error("There is no warband");
const [cheap] = band.recruits.filter(({ hireable }) => hireable);
const priced = [readChange(`${band.id}/${cheap?.id}.cost=x3`)];
const FIGHTS = 40;
const ORDER = { warbandId: band.id, changes: [], fights: FIGHTS, styleIds: ["usual"], without: [], campaigns: 4, missions: 6, seed: 2 };

describe("battles that are remembered", () => {
  it("are fought once, however often they come up, and all that is found out stays the same", async () => {
    const { world, foughtBy } = counted();
    const remembered = remembering(world, inMind());
    const study = (worldWith: typeof world, changes = ORDER.changes as typeof priced) => studyBand(crewOf([jobPlayer(worldWith)]), worldWith, { ...ORDER, changes });
    const [asItIs, withPrices] = [await study(world), await study(world, priced)];
    expect(withPrices).not.toEqual(asItIs);

    const atFirst = await foughtBy(async () => expect(await study(remembered)).toEqual(asItIs));
    expect(await foughtBy(async () => expect(await study(remembered)).toEqual(asItIs))).toBe(0);
    // What the fighters are worth is learned from the same fights whatever they cost.
    const thenPriced = await foughtBy(async () => expect(await study(remembered, priced)).toEqual(withPrices));
    expect(thenPriced).toBeGreaterThan(0);
    expect(thenPriced).toBeLessThanOrEqual(atFirst - FIGHTS);
  });

  it("are others with other dice, other fighters, other enemies or other weapons, and without a mission", async () => {
    const { world, foughtBy } = counted();
    const memory = inMind();
    const roster: BattleReadyRoster = { warbandId: "w", warbandName: "Mob", warbandTypeId: band.id, rating: 10, abilities: [], fighters: [{ id: "f1", name: "Griet", recruitId: cheap?.id ?? "", stats: { move: 6, toughness: 3, wounds: 9, size: 2 }, equipment: [] }] };
    const encounter = { name: "The gate", opposition: { name: "Imps", rating: 10, fighters: roster.fighters }, terrains: [] };
    const weapon = context().theme.equipment.find((item) => item.weapon)?.id;
    const fight = (seed: number, one = roster, other: typeof encounter | undefined = encounter, changes = ORDER.changes as typeof priced) => () => remembering(world, memory)(changes).battles(new SeededRandom(seed)).fight(one, other);
    await fight(1)();
    expect(await foughtBy(fight(1))).toBe(0);
    expect(await foughtBy(fight(2))).toBe(1);
    expect(await foughtBy(fight(1, { ...roster, fighters: roster.fighters.map((fighter) => ({ ...fighter, stats: { ...fighter.stats, toughness: 4 } })) }))).toBe(1);
    expect(await foughtBy(fight(1, roster, { ...encounter, name: "The bridge" }))).toBe(1);
    expect(await foughtBy(fight(1, roster, encounter, [readChange(`${weapon}.weapon.*=x2`)]))).toBe(1);
    const unasked = () => remembering(world, memory)([]).battles(new SeededRandom(1)).fight(roster);
    await unasked();
    expect(await foughtBy(unasked)).toBe(1);
  });

  it("leave the dice where the battle had left them", async () => {
    const { world } = counted();
    const memory = inMind();
    const diceAfter = async () => {
      const dice = new SeededRandom(5);
      const fighters = [{ id: "f1", name: "Griet", recruitId: cheap?.id ?? "", stats: { move: 6, toughness: 3, wounds: 9, size: 2 }, equipment: [] }];
      await remembering(world, memory)([]).battles(dice).fight({ warbandId: "w", warbandName: "Mob", warbandTypeId: band.id, rating: 10, abilities: [], fighters }, { name: "The gate", opposition: { name: "Imps", rating: 10, fighters }, terrains: [] });
      return dice.position;
    };
    const first = await diceAfter();
    expect(first).not.toBe(new SeededRandom(5).position);
    expect(await diceAfter()).toBe(first);
  });
});

describe("battles in a file", () => {
  it("are remembered by whoever opens it, now and later, and one that nobody fought isn't", async () => {
    const folder = mkdtempSync(join(tmpdir(), "battles-"));
    onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
    const file = join(folder, "new", "battles.db");
    const [one, other] = [battlesInFile(file), battlesInFile(file)];
    const { report, dice } = { report: await new SimulatedBattle(context().theme, new SeededRandom(1)).fight({ warbandId: "w", warbandName: "Mob", warbandTypeId: band.id, rating: 10, abilities: [], fighters: [] }), dice: 7 };
    expect(await other.recall("gate")).toBeNull();
    await one.keep("gate", { report, dice });
    await other.keep("gate", { report, dice });
    expect(await other.recall("gate")).toEqual({ report, dice });
    expect(await battlesInFile(file).recall("gate")).toEqual({ report, dice });
  });
});
