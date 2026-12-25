// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AftermathScreenModel, FallenModel, Fate, VeteranModel } from "../../../../src/application/view/viewModel";
import type { AfterBattleMoment } from "../../../../src/presentation/afterBattle/afterBattleMoments";
import { AfterBattleScreen } from "../../../../src/presentation/afterBattle/afterBattleScreen";
import type { AfterBattleViewMaker, Fought } from "../../../../src/presentation/afterBattle/afterBattleView";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import { figureOf } from "../../../../src/application/figures";
import { style, twoLooks } from "../camp/campFixtures";

/** Longer than the title stands, and than a fate is waited for or looked at, in milliseconds. */
const A_WHILE = 5000;
const STILL_WAITING = 1000;

const veteran = (id: string): VeteranModel => ({ fighterId: id, recruitId: "rioter", lastingInjuries: [], name: `Fighter ${id}`, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), gains: [] });
const fallen = (id: string, fate: Fate): FallenModel => ({ ...veteran(id), fate, verdict: `${fate} verdict`, consequence: `${fate} consequence`, scar: fate === "scarred" ? "lost-eye" : null });
const MODEL: AftermathScreenModel = {
  kind: "aftermath",
  battleId: "battle",
  warbandType: "mob",
  title: "Victory",
  mission: "Rob the mill",
  outcome: "won",
  summary: "Beat the millers after 3 rounds.",
  battlefield: null,
  abilities: [],
  underdog: null,
  fellLabel: "3 of 5 fell",
  succession: { title: "Fighter e takes over", text: "The old one is dead." },
  fallen: [fallen("c", "dead"), fallen("b", "wounded"), fallen("a", "recovered")],
  standing: [veteran("d"), veteran("e")],
  loot: [],
  totalLabel: "",
  total: "",
  upkeepNote: "",
  statistics: { label: "Statistics", intent: { type: "showStatistics", of: "last" }, enabled: true, reason: null },
  continue: { label: "Back", intent: { type: "enterCamp" }, enabled: true, reason: null },
};

let told: string[];
let shown: readonly Fought[];
let moments: AfterBattleMoment[];
let left: number;
/** The game's look, 3D at first. */
let look: ReturnType<typeof twoLooks>;
let screen: AfterBattleScreen;

/** A view that writes down what it is told, and lays out the tags. */
const written: AfterBattleViewMaker = (_setting, fought) => {
  shown = fought;
  const element = document.createElement("div");
  element.append(...fought.map(({ tag }) => tag));
  return {
    element,
    opened: Promise.resolve(),
    awaitFate: (id) => told.push(`await ${id}`),
    showFate: (id, fate) => told.push(`${id} ${fate}`),
    lookAtAll: () => told.push("all"),
    dispose: () => told.push("gone"),
  };
};
const open = async (model = MODEL, afterBattle = () => Promise.resolve(written)) => {
  const styles = new CampStyles([{ ...style("3d"), afterBattle }, { ...style("pixel"), afterBattle }], look);
  screen = new AfterBattleScreen(model, { styles, announce: (moment) => moments.push(moment) }, () => {
    left += 1;
  });
  document.body.append(screen.element);
  await vi.advanceTimersByTimeAsync(A_WHILE);
};
const tag = (id: string) => screen.element.querySelector<HTMLButtonElement>(`button[data-fighter="${id}"]`) as HTMLButtonElement;
const button = (words: string) => [...screen.element.querySelectorAll<HTMLButtonElement>("footer button")].find(({ textContent }) => textContent?.includes(words));
const revealed = () => [...screen.element.querySelectorAll<HTMLElement>("[data-fate]")].map(({ dataset }) => `${dataset["fighter"]} ${dataset["fate"]}`);

beforeEach(() => {
  vi.useFakeTimers();
  told = [];
  moments = [];
  left = 0;
  look = twoLooks();
});
afterEach(() => {
  screen.dispose();
  screen.element.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the screen after a battle", () => {
  it("shows everybody who fought and gives no fate away: not in words, in the order they lie in, nor by who leads now", async () => {
    await open();
    expect(shown.map(({ id, fell }) => `${id}${fell ? " fell" : ""}`)).toEqual(["a fell", "b fell", "c fell", "d", "e"]);
    expect(revealed()).toEqual([]);
    for (const secret of ["verdict", "consequence", "takes over", "dead"]) expect(screen.element.outerHTML).not.toContain(secret);
    expect(button("Count the loot")).toBeUndefined();
    expect(told).toEqual([]);
    expect(moments).toEqual([{ type: "opened" }]);
  });

  it("tells one fate for each click, after a while of waiting", async () => {
    await open();
    tag("b").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(told).toEqual(["await b"]);
    expect(revealed()).toEqual([]);
    // Nobody else is asked after meanwhile.
    tag("c").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toEqual(["await b", "b wounded", "all"]);
    expect(revealed()).toEqual(["b wounded"]);
    expect(tag("b").textContent).toContain("wounded verdict");
    expect(tag("c").textContent).not.toContain("verdict");
    expect(moments.map(({ type }) => type)).toEqual(["opened", "fateAwaited", "fateRevealed"]);
    // A fate already known isn't told again.
    tag("b").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toHaveLength(3);
  });

  it("lets the player on only once every fate is known, and says then who leads", async () => {
    await open();
    for (const id of ["a", "b", "c"]) {
      expect(button("Count the loot")).toBeUndefined();
      tag(id).click();
      await vi.advanceTimersByTimeAsync(A_WHILE);
    }
    expect(screen.element.textContent).toContain("Fighter e takes over");
    button("Count the loot")?.click();
    expect(left).toBe(1);
  });

  it("tells all fates at once to a player who won't wait", async () => {
    await open();
    button("Tell me all")?.click();
    expect(revealed().toSorted()).toEqual(["a recovered", "b wounded", "c dead"]);
    expect(button("Count the loot")).toBeDefined();
  });

  it("takes a player at the keyboard from one fallen fighter to the next, then to the way on", async () => {
    await open();
    tag("a").focus();
    for (const next of ["b", "c"]) {
      (document.activeElement as HTMLElement).click();
      await vi.advanceTimersByTimeAsync(A_WHILE);
      expect(document.activeElement).toBe(tag(next));
    }
    (document.activeElement as HTMLElement).click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(document.activeElement).toBe(button("Count the loot"));
  });

  it("goes straight on when nobody fell", async () => {
    await open({ ...MODEL, fallen: [], succession: null });
    expect(button("Tell me all")).toBeUndefined();
    button("Count the loot")?.click();
    expect(left).toBe(1);
  });

  it("shows pictures where 3D can't be drawn, and asks after the fallen there as well", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await open(MODEL, () => Promise.reject(new Error("no 3D here")));
    const picture = (id: string) => tag(id).parentElement?.querySelector("img")?.getAttribute("src");
    expect(["a", "b", "c"].map(picture)).toEqual(["rioter-hurt.png", "rioter-hurt.png", "rioter-hurt.png"]);
    tag("a").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(screen.element.querySelector(".looked-at img")).not.toBeNull();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(revealed()).toEqual(["a recovered"]);
    // Back on their feet.
    expect(picture("a")).toBe("rioter.png");
    button("Tell me all")?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(picture("c")).toBe("rioter-hurt.png");
  });

  it("draws everybody anew when the look changes, with what the player knows of them and whoever they wait to learn of", async () => {
    await open();
    tag("b").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    tag("c").click();
    told = [];
    look.choose("pixel");
    screen.redress();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(told).toEqual(["gone", "b wounded", "await c"]);
    expect(revealed()).toEqual(["b wounded"]);
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told.slice(3)).toEqual(["c dead", "all"]);
    expect(screen.element.dataset["phase"]).toBe("choosing");
    // It opened once, and is still open.
    expect(moments.map(({ type }) => type).filter((type) => type === "opened" || type === "closed")).toEqual(["opened"]);
  });

  it("makes one view when the look changes while one is loading", async () => {
    const asked: ((make: AfterBattleViewMaker) => void)[] = [];
    await open(MODEL, () => new Promise((load) => asked.push(load)));
    look.choose("pixel");
    screen.redress();
    look.choose("3d");
    screen.redress();
    for (const load of asked) load(written);
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(screen.element.querySelectorAll(".after-battle-stage > div")).toHaveLength(1);
    expect(told).toEqual([]);
    screen.dispose();
    expect(told).toEqual(["gone"]);
  });

  it("tells nothing more once it is left", async () => {
    await open();
    tag("a").click();
    screen.dispose();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toEqual(["await a", "gone"]);
    expect(moments.at(-1)).toEqual({ type: "closed" });
    // Left before its view had loaded, it makes none.
    told = [];
    await open();
    screen.dispose();
    expect(told).toEqual(["gone"]);
  });
});
