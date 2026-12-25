// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fighterStatuses } from "../../../../src/application/debug/fighterStatuses";
import type { Intent } from "../../../../src/application/view/intent";
import { strategicViewModel } from "../../../../src/application/view/strategicViewModel";
import type { BoardScreenModel, CampScreenModel } from "../../../../src/application/view/viewModel";
import { ParchmentBoard } from "../../../../src/presentation/dom/board/parchmentBoard";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SheetsOver, StandingBoard } from "../../../../src/presentation/camp/campScene";
import { CampScreen } from "../../../../src/presentation/camp/campScreen";
import type { CampScreenParts } from "../../../../src/presentation/camp/campScreen";
import type { CampStyle } from "../../../../src/presentation/camp/campStyles";
import type { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";
import { context, newCampaign, run, withLevels } from "../../support/fixtures";
import { campStyles, settle } from "./campFixtures";

const ctx = context();
const campaign = withLevels(newCampaign(ctx), { "gaping-jaw": 1 });
const { screen: model } = strategicViewModel(campaign, ctx, { notice: null, busy: false }) as { screen: CampScreenModel };
const { screen: board } = strategicViewModel(run(newCampaign(ctx), { type: "goTo", phase: "board" }, ctx), ctx, { notice: null, busy: false }) as { screen: BoardScreenModel };
const JAW: CampTarget = { kind: "building", id: "gaping-jaw" };
const LEADER = { kind: "fighter", id: model.roster.find(({ recruitId }) => recruitId === "leader")?.fighterId ?? "" } as const satisfies CampTarget;
const WIDE = 1280;
const NARROW = 390;

/** A view that only records what it is told. */
class RecordingScene implements CampScene {
  readonly element = document.createElement("div");
  readonly setting: CampSetting;
  readonly whereabouts: Whereabouts;
  readonly shown: CampSceneModel[] = [];
  readonly awake: boolean[] = [];
  disposed = false;
  /** The visits to its board: whether each was at once, the sheets laid over it, and what says the viewer is there, and back on the road once they leave. */
  readonly visits: { readonly atOnce: boolean; readonly sheets: SheetsOver; readonly come: () => void; back: (() => void) | null }[] = [];
  readonly board?: StandingBoard;
  readonly pick: (target: CampTarget) => void;
  private readonly first: CampTarget | null;

  constructor(kind: string, setting: CampSetting, first: CampTarget | null, hasBoard: boolean, pick: (target: CampTarget) => void, whereabouts: Whereabouts) {
    this.setting = setting;
    this.whereabouts = whereabouts;
    if (hasBoard) {
      this.board = {
        comeUp: (sheets, atOnce) => {
          sheets.room();
          return new Promise((come) => this.visits.push({ atOnce, sheets, come, back: null }));
        },
        goBack: () =>
          new Promise((back) => {
            const visit = this.visits.at(-1);
            if (visit) visit.back = back;
          }),
      };
    }
    this.element.dataset["scene"] = kind;
    this.first = first;
    this.pick = pick;
  }
  show(shown: CampSceneModel): void {
    this.shown.push(shown);
  }
  setShown(shown: boolean): void {
    this.awake.push(shown);
  }
  opensOn({ selected }: CampSceneModel): CampTarget | null {
    return selected ?? this.first;
  }
  dispose(): void {
    this.disposed = true;
    this.element.remove();
  }
}

let made: Map<string, RecordingScene[]>;
let remembered: string[];
let restyled: string[];
let intents: Intent[];
let screen: CampScreen;
let element: HTMLElement;

function kind(id: string, more: { readonly wait?: Promise<void>; readonly first?: CampTarget; readonly board?: boolean } = {}): CampScreenParts["kinds"][number] {
  const maker: CampSceneMaker = (setting, pick, _sheets, whereabouts) => {
    const scene = new RecordingScene(id, setting, more.first ?? null, more.board ?? false, pick, whereabouts);
    made.set(id, [...(made.get(id) ?? []), scene]);
    return scene;
  };
  return { id, name: id, load: () => (more.wait ?? Promise.resolve()).then(() => maker) };
}

function open(overrides: Partial<CampScreenParts> = {}, width = WIDE): void {
  screen = new CampScreen({ kinds: [kind("camp"), kind("band")], chosen: "camp", fallback: "band", remember: (id) => remembered.push(id), styles: campStyles((id) => restyled.push(id)), ...overrides }, new ParchmentBoard(new Map()));
  document.body.append(screen.element);
  element = screen.element;
  Object.defineProperty(element, "clientWidth", { value: width });
  screen.render(model, (intent) => intents.push(intent));
}

const sceneOf = (id: string) => {
  const found = made.get(id)?.at(-1);
  if (!found) throw new Error(`No ${id} was made`);
  return found;
};
const switchTo = (id: string) => element.querySelector<HTMLButtonElement>(`[data-option="${id}"]`)?.click();
/** Opens the tray of styles and picks one. */
const drawIn = (styleId: string) => {
  element.querySelector<HTMLButtonElement>(".style-picker .tray-button")?.click();
  element.querySelector<HTMLButtonElement>(`[data-look="${styleId}"]`)?.click();
};
const card = () => element.querySelector(".camp-card");

beforeEach(() => {
  made = new Map();
  remembered = [];
  restyled = [];
  intents = [];
});

afterEach(() => {
  screen.dispose();
  screen.element.remove();
  vi.restoreAllMocks();
});

describe("the camp screen", () => {
  it("shows the view chosen once it has loaded, and tells it what is in the camp", async () => {
    open();
    expect(element.textContent).toContain("Setting up camp");
    await settle();
    expect(element.textContent).not.toContain("Setting up camp");
    const [shown] = sceneOf("camp").shown;
    expect(shown?.buildings.find(({ id }) => id === "gaping-jaw")).toMatchObject({ status: "built", level: 1 });
    expect(shown?.band.map(({ recruitId }) => recruitId)).toContain("leader");
    expect(made.has("band")).toBe(false);
  });

  it("switches views, remembers the choice, and keeps the one left, asleep, for when it is wanted again", async () => {
    open();
    await settle();
    switchTo("band");
    await settle();
    expect(remembered).toEqual(["band"]);
    expect(element.querySelector('[data-option="band"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(sceneOf("camp").element.hidden).toBe(true);
    expect(sceneOf("camp").awake.at(-1)).toBe(false);
    expect(sceneOf("band").element.hidden).toBe(false);
    switchTo("camp");
    switchTo("camp");
    expect(remembered).toEqual(["band", "camp"]);
    expect(made.get("camp")).toHaveLength(1);
    expect(sceneOf("camp").awake.at(-1)).toBe(true);
  });

  it("makes the views again for another warband", async () => {
    open();
    await settle();
    const first = sceneOf("camp");
    screen.render(model, () => undefined);
    expect(made.get("camp")).toHaveLength(1);
    first.whereabouts.spot = { along: 12, aside: 0 };
    screen.render({ ...model, warbandType: "landsknechts" }, () => undefined);
    await settle();
    expect(first.disposed).toBe(true);
    expect(made.get("camp")).toHaveLength(2);
    expect(sceneOf("camp").whereabouts.spot).toBeNull();
  });

  it("draws every view in the style chosen from its tray, on the view looked at with what was picked still picked, and remembers it", async () => {
    const styles = campStyles((id) => restyled.push(id));
    const loadedIn: string[] = [];
    const told = (id: string) => ({ ...kind(id), load: (chosen: CampStyle) => (loadedIn.push(`${id} in ${chosen.id}`), kind(id).load(chosen)) });
    open({ kinds: [told("camp"), told("band")], styles });
    await settle();
    switchTo("band");
    await settle();
    sceneOf("band").pick(LEADER);
    await settle();
    expect(card()?.querySelector("img")?.getAttribute("src")).toBe("leader.png");
    const before = [sceneOf("camp"), sceneOf("band")];
    sceneOf("camp").whereabouts.spot = { along: 12, aside: 0 };
    drawIn("pixel");
    await settle();
    expect(before.map(({ disposed }) => disposed)).toEqual([true, true]);
    expect(restyled).toEqual(["pixel"]);
    expect(remembered).toEqual(["band"]);
    expect(sceneOf("band").setting).toEqual(styles.settingFor("mad-megs-mob"));
    expect(sceneOf("band").shown.at(-1)?.selected).toEqual(LEADER);
    expect(card()?.querySelector("img")?.getAttribute("src")).toBe("pixels/leader.png");
    switchTo("camp");
    await settle();
    expect(loadedIn).toEqual(["camp in 3d", "band in 3d", "band in pixel", "camp in pixel"]);
    expect(sceneOf("camp").whereabouts.spot).toEqual({ along: 12, aside: 0 });
  });

  it("drops a view that finishes loading once another style is chosen", async () => {
    let release = () => undefined as void;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    open({ kinds: [{ ...kind("camp"), load: (chosen) => (chosen.id === "3d" ? kind("camp", { wait: slow }) : kind("camp")).load(chosen) }] });
    drawIn("pixel");
    await settle();
    release();
    await settle();
    expect(made.get("camp")).toHaveLength(1);
    expect(sceneOf("camp").disposed).toBe(false);
  });

  it("drops a view that finishes loading after its camp was left", async () => {
    let release = () => undefined as void;
    open({
      kinds: [kind("camp", {
        wait: new Promise<void>((resolve) => {
          release = resolve;
        }),
      })],
    });
    screen.dispose();
    release();
    await settle();
    expect(made.has("camp")).toBe(false);
  });

  it("falls back to a view that can be shown where the one chosen can't, without remembering it", async () => {
    const warned = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    open({ kinds: [{ id: "camp", name: "Camp", load: () => Promise.reject(new Error("no WebGL")) }, kind("band")] });
    await settle();
    expect(warned).toHaveBeenCalledOnce();
    expect(element.querySelector('[data-option="band"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(sceneOf("band").element.hidden).toBe(false);
    expect(remembered).toEqual([]);
  });

  it("offers a button for the missions only where the camp with their board can't be shown", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const toMissions = () => [...element.querySelectorAll("button")].find((button) => button.textContent === "Missions");
    open();
    await settle();
    expect(toMissions()).toBeUndefined();
    screen.dispose();
    open({ kinds: [{ id: "camp", name: "Camp", load: () => Promise.reject(new Error("no WebGL")) }, kind("band")] });
    await settle();
    toMissions()?.click();
    expect(intents).toEqual([{ type: "goTo", phase: "board" }]);
  });

  it("shows the game's logo as a sign that leads nowhere", () => {
    open();
    const sign = element.querySelector('img[alt="Looting Hell"]');
    expect(sign).not.toBeNull();
    expect(sign?.closest("a, button")).toBeNull();
  });

  it("starts on the first view when the one remembered is no longer offered", async () => {
    open({ chosen: "painted" });
    await settle();
    expect(element.querySelector('[data-option="camp"]')?.getAttribute("aria-pressed")).toBe("true");
  });

  it("opens the card of what a view reports picked, and closes it on Escape", async () => {
    open();
    await settle();
    sceneOf("camp").pick(JAW);
    expect(card()?.getAttribute("data-improvement")).toBe("gaping-jaw");
    expect(sceneOf("camp").shown.at(-1)?.selected).toEqual(JAW);
    sceneOf("camp").pick(JAW);
    expect(card()).not.toBeNull();
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(card()).toBeNull();
    expect(sceneOf("camp").shown.at(-1)?.selected).toBeNull();
  });

  it("opens with the card it is told to, and offers to edit a fighter's type only where there is an editor", async () => {
    const [fighter] = model.roster;
    const target: CampTarget = { kind: "fighter", id: fighter!.fighterId };
    const editButton = () => [...element.querySelectorAll<HTMLButtonElement>(".camp-card button")].find((button) => button.textContent?.startsWith("Edit"));
    open({ opensOn: target });
    await settle();
    expect(card()?.getAttribute("data-fighter-card")).toBe(fighter?.fighterId);
    expect(editButton()).toBeUndefined();
    screen.dispose();
    const edited: unknown[] = [];
    open({ opensOn: target, typeEditor: { open: (...asked) => edited.push(asked) } });
    await settle();
    editButton()?.click();
    expect(edited).toEqual([[model.warbandType, fighter]]);
    sceneOf("camp").pick(JAW);
    expect(editButton()).toBeUndefined();
  });

  it("folds debug mode's statuses away on a fighter's card, and once opened keeps them so through changes and other cards", async () => {
    const { screen: tester } = strategicViewModel(campaign, ctx, { notice: null, busy: false }, { statuses: fighterStatuses(ctx.ruleset) }) as { screen: CampScreenModel };
    const fold = () => element.querySelector<HTMLDetailsElement>(".camp-card details");
    const emit = (intent: Intent) => intents.push(intent);
    open({ opensOn: LEADER });
    await settle();
    expect(fold()).toBeNull();
    screen.render(tester, emit);
    expect(fold()?.open).toBe(false);
    fold()?.querySelector("summary")?.click();
    const [first] = tester.roster.find(({ fighterId }) => fighterId === LEADER.id)?.statuses ?? [];
    const button = fold()?.querySelector("button");
    expect(button?.getAttribute("aria-pressed")).toBe("false");
    button?.click();
    expect(intents).toEqual([first?.intent]);
    screen.render(tester, emit);
    expect(fold()?.open).toBe(true);
    sceneOf("camp").pick(JAW);
    sceneOf("camp").pick(LEADER);
    expect(fold()?.open).toBe(true);
    fold()?.querySelector("summary")?.click();
    screen.render(tester, emit);
    expect(fold()?.open).toBe(false);
  });

  it("leaves for the missions when a view reports their board picked", async () => {
    open();
    await settle();
    sceneOf("camp").pick({ kind: "missions" });
    expect(intents).toEqual([{ type: "goTo", phase: "board" }]);
    expect(card()).toBeNull();
  });

  it("opens a view on its own first pick where a card fits beside it, and not on a narrow screen", async () => {
    const kinds = () => [kind("camp"), kind("band", { first: JAW })];
    open({ kinds: kinds() });
    await settle();
    switchTo("band");
    await settle();
    expect(card()).not.toBeNull();
    screen.dispose();
    open({ kinds: kinds() }, NARROW);
    await settle();
    switchTo("band");
    await settle();
    expect(card()).toBeNull();
  });

  describe("while the missions are read", () => {
    const emit = (intent: Intent) => intents.push(intent);
    const reading = () => element.querySelector<HTMLElement>(".quest-board")?.dataset["reading"];
    const withBoard = () => [kind("camp", { board: true }), kind("band")];

    it("walks up to the board from the camp, and shows the sheets once there", async () => {
      open({ kinds: withBoard() });
      await settle();
      screen.renderBoard(board, emit);
      expect(reading()).toBe("coming");
      const [visit] = sceneOf("camp").visits;
      expect(visit?.atOnce).toBe(false);
      visit?.come();
      await settle();
      expect(reading()).toBe("there");
      expect(element.querySelectorAll("[data-mission]")).toHaveLength(board.missions.length);
      // Drawn again, as after a notice, the player is still there.
      screen.renderBoard(board, emit);
      expect(reading()).toBe("there");
      expect(sceneOf("camp").visits).toHaveLength(1);
      expect(element.querySelectorAll(".quest-board")).toHaveLength(1);
    });

    it("goes back to the camp on Escape, as with the button", async () => {
      open({ kinds: withBoard() });
      await settle();
      screen.renderBoard(board, emit);
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(intents).toEqual([{ type: "goTo", phase: "camp" }]);
      const [visit] = sceneOf("camp").visits;
      screen.render(model, emit);
      expect(visit?.back).not.toBeNull();
      // Whoever turned back on the way there is no longer coming.
      visit?.come();
      await settle();
      expect(element.classList.contains("reading")).toBe(false);
      expect(reading()).toBe("leaving");
    });

    it("has the sheets follow those on the board, there and back, and puts them away once back", async () => {
      open({ kinds: withBoard() });
      await settle();
      screen.renderBoard(board, emit);
      const [visit] = sceneOf("camp").visits;
      expect([visit?.sheets.follow([], 0), visit?.sheets.follow([], 1)]).toEqual([false, true]);
      visit?.come();
      await settle();
      screen.render(model, emit);
      expect(element.querySelector<HTMLElement>(".quest-board")?.inert).toBe(true);
      expect([visit?.sheets.follow([], 0.9), visit?.sheets.follow([], 0)]).toEqual([true, false]);
      visit?.back?.();
      await settle();
      expect(element.querySelector(".quest-board")).toBeNull();
    });

    it("takes the sheets on their way back away with the camp, when it is drawn anew in another style", async () => {
      open({ kinds: withBoard() });
      await settle();
      screen.renderBoard(board, emit);
      sceneOf("camp").visits[0]?.come();
      await settle();
      screen.render(model, emit);
      expect(reading()).toBe("leaving");
      drawIn("pixel");
      await settle();
      expect(element.querySelector(".quest-board")).toBeNull();
    });

    it("shows one set of sheets to whoever turns round on the way back", async () => {
      open({ kinds: withBoard() });
      await settle();
      screen.renderBoard(board, emit);
      const [first] = sceneOf("camp").visits;
      first?.come();
      await settle();
      screen.render(model, emit);
      screen.renderBoard(board, emit);
      first?.back?.();
      await settle();
      expect(element.querySelectorAll(".quest-board")).toHaveLength(1);
      expect(reading()).toBe("coming");
    });

    it("stands before the board at once when the game is opened there or comes back from the line-up", async () => {
      screen = new CampScreen({ kinds: withBoard(), chosen: "camp", fallback: "band", remember: () => undefined, styles: campStyles() }, new ParchmentBoard(new Map()));
      element = screen.renderBoard(board, emit);
      // Painted planks stand in until the camp can be seen.
      expect(reading()).toBe("planks");
      await settle();
      expect(reading()).toBe("planks");
      const [visit] = sceneOf("camp").visits;
      expect(visit?.atOnce).toBe(true);
      visit?.come();
      await settle();
      expect(reading()).toBe("there");
      screen.rest();
      expect(sceneOf("camp").awake.at(-1)).toBe(false);
      screen.renderBoard(board, emit);
      expect(sceneOf("camp").awake.at(-1)).toBe(true);
      expect(made.get("camp")).toHaveLength(1);
      expect(reading()).toBe("there");
    });

    it("lays the sheets on painted planks in a view with no board of its own", async () => {
      open({ chosen: "band" });
      await settle();
      screen.renderBoard(board, emit);
      await settle();
      expect(reading()).toBe("planks");
    });
  });
});
