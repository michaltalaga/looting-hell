import { describe, expect, it } from "vitest";
import type { TacticalViewModel } from "../../../src/application/view/battle/tacticalViewModel";
import { gridOf } from "../../../src/composition/battlefieldProviders";
import { bandSizeFrom, behindFrom, composeTrial, firstFrom, moodFrom, MOST_A_SIDE, placeFrom, TRIAL_BAND_SIZES, TRIAL_MOODS, trialPlaces } from "../../../src/composition/composeTrial";
import type { TacticalState } from "../../../src/domain/battle/tacticalState";
import { SeededRandom } from "../../../src/infrastructure/random/seededRandom";
import { LOOTING_HELL } from "../../../src/themes/lootingHell/lootingHellTheme";
import { TRIAL_BANDS } from "../../../src/themes/trialBattle/trialBands";
import { DRESSED_FIGHTERS } from "../support/dressedFighters";

const BIGGEST = MOST_A_SIDE;
const PLACES = trialPlaces("bright");
const KINDS = [...new Set(TRIAL_BANDS.flatMap((band) => band.recruits.map((recruit) => recruit.id)))];
const CREATURES = ["flayer", "hellhound"];
const FRAME = 1 / 30;

function trial(fightersASide: number, seed = 3, place = "", first = "", against = "", behind = "") {
  const shown: TacticalViewModel[] = [];
  let finished = 0;
  const { battle } = composeTrial({ fightersASide, first: firstFrom(`?first=${first}`), against: firstFrom(`?against=${against}`, "against"), behind: behindFrom(`?behind=${behind}`), place: placeFrom(`?place=${place}`), view: { show: (model) => shown.push(model) }, random: new SeededRandom(seed), finish: () => (finished += 1) });
  battle.start();
  return { battle, last: () => shown.at(-1) as TacticalViewModel, finished: () => finished };
}

const sides = ({ battle }: TacticalState) => battle.sides.map(({ id }) => battle.fighters.filter(({ sideId }) => sideId === id));

describe("the trial battle", () => {
  it.each(TRIAL_BAND_SIZES)("fields %i armed fighters a side, as many kinds among them as there is room for", (size) => {
    const { state } = trial(size).battle;
    for (const side of sides(state)) expect(side).toHaveLength(size);
    for (const side of sides(state)) expect(new Set(side.map((fighter) => fighter.recruitId))).toEqual(new Set(KINDS.slice(0, size)));
    for (const weapons of Object.values(state.arms)) expect(weapons.length).toBeGreaterThan(0);
  });

  it.each(PLACES.map(({ id }) => id))("%s has buildings and more, and room for the biggest bands", (id) => {
    for (const seed of [1, 2, 3]) {
      const { battle } = trial(BIGGEST, seed, id);
      const { board } = battle.state.battle;
      expect(board.terrainId).toBe(id);
      const kinds = new Set(board.pieces.map(({ propId }) => LOOTING_HELL.battlefield?.props.find((prop) => prop.id === propId)?.kind));
      expect(kinds).toContain("building");
      expect(kinds.size).toBeGreaterThan(2);
      expect(battle.state.battle.fighters).toHaveLength(BIGGEST * 2);
    }
  });

  it("has the gate of Hell to break down where the address asks for that place, and nothing of the kind elsewhere", () => {
    expect(trial(1, 3, "before-the-gate").battle.state.battle).toMatchObject({ board: { terrainId: "before-the-gate" }, barrier: { propId: "gate-leaf" } });
    expect(trial(1).battle.state.battle.barrier).toBeUndefined();
  });

  it("has as many of the enemy behind that gate as the address asks for, and nobody where there is no gate", () => {
    const sidesAndBehind = (place: string, behind: string) => {
      const { battle } = trial(3, 3, place, "", "", behind).battle.state;
      return [battle.fighters.length - 3, battle.barrier?.behind?.length ?? 0];
    };
    expect(sidesAndBehind("before-the-gate", "2")).toEqual([1, 2]);
    expect(sidesAndBehind("before-the-gate", "3")).toEqual([0, 3]);
    for (const none of ["", "-1", "some"]) expect(sidesAndBehind("before-the-gate", none)).toEqual([3, 0]);
    expect(sidesAndBehind("", "2")).toEqual([3, 0]);
  });

  it("has a place far larger than any mission's, to walk about before anybody is met", () => {
    const { battle } = trial(TRIAL_BAND_SIZES[0], 3, "open-country");
    const { board } = battle.state.battle;
    const largest = Math.max(...(LOOTING_HELL.battlefield?.sizes ?? []).map((size) => size.along * size.across));
    expect(gridOf(board).cells.length).toBeGreaterThan(largest * 1.5);
    const [own = [], guards = []] = sides(battle.state);
    for (const one of own) for (const guard of guards) expect(Math.hypot(one.at.x - guard.at.x, one.at.z - guard.at.z)).toBeGreaterThan(20);
  });

  it("shows a picture of each place in each mood, and opens in the first unless the address asks for another", () => {
    const pictures = TRIAL_MOODS.flatMap(({ id }) => trialPlaces(id)).map(({ picture }) => picture);
    expect(new Set(pictures).size).toBe(PLACES.length * TRIAL_MOODS.length);
    const [first, second] = PLACES;
    expect(placeFrom(`?place=${second?.id}`).id).toBe(second?.id);
    for (const search of ["", "?place=nowhere"]) expect(placeFrom(search).id).toBe(first?.id);
  });

  it("opens in the mood the address asks for, else the one last chosen, else grimdark", () => {
    expect(moodFrom("?mood=bright", "grimdark")).toBe("bright");
    expect(moodFrom("?mood=cheerful", "bright")).toBe("bright");
    expect(moodFrom("", "cheerful")).toBe("grimdark");
    expect(moodFrom("", null)).toBe("grimdark");
  });

  it("fields dressed figures and all of hell's creatures, and nothing older, while its bands are small", () => {
    const { state } = trial(TRIAL_BAND_SIZES[0]).battle;
    const fielded = (sides(state)[0] ?? []).map((fighter) => fighter.recruitId);
    expect(fielded).toEqual(expect.arrayContaining(CREATURES));
    expect([...DRESSED_FIGHTERS, ...CREATURES]).toEqual(expect.arrayContaining(fielded));
  });

  it("offers another fight, not a camp, once it is over", () => {
    const { battle, last, finished } = trial(TRIAL_BAND_SIZES[0]);
    battle.handle({ type: "retreat" });
    battle.frame(FRAME);
    expect(last().banner?.leave.label).toBe("Fight again");
    battle.handle({ type: "leave" });
    expect(finished()).toBe(1);
  });

  it("puts any fighter type of the game that the address asks for before the others of the side it is asked for, with what it holds, and leaves the other side as it was", () => {
    const bandsWith = (first: string, against = "") => sides(trial(3, 3, "", first, against).battle.state).map((side) => side.map((fighter) => fighter.recruitId));
    const [own = [], enemies] = bandsWith("");
    expect(bandsWith("arquebusier")).toEqual([["arquebusier", ...own.slice(0, -1)], enemies]);
    expect(bandsWith("", "looter")).toEqual([own, ["looter", ...(enemies ?? []).slice(0, -1)]]);
    expect(bandsWith("nobody")).toEqual([own, enemies]);
    const { arms, battle } = trial(1, 3, "", "arquebusier").battle.state;
    const shooter = battle.fighters.find((fighter) => fighter.recruitId === "arquebusier");
    expect(arms[shooter?.id ?? ""]?.map(({ name }) => name)).toEqual(["Arquebus"]);
  });

  it("takes its size from the address, if a side may bring that many", () => {
    for (const size of [1, 7, 20, 50]) expect(bandSizeFrom(`?fighters=${size}`)).toBe(size);
    for (const search of ["", "?fighters=0", "?fighters=7.5", "?fighters=many", "?fighters=2000"]) expect(bandSizeFrom(search)).toBe(TRIAL_BAND_SIZES[0]);
  });
});
