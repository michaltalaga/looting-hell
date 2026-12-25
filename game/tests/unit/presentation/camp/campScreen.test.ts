// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Intent } from "../../../../src/application/view/intent";
import { strategicViewModel } from "../../../../src/application/view/strategicViewModel";
import type { BoardScreenModel, CampScreenModel } from "../../../../src/application/view/viewModel";
import { ParchmentBoard } from "../../../../src/presentation/dom/board/parchmentBoard";
import type { CampScene, CampSceneMaker, CampSceneModel, CampTarget, StandingBoard } from "../../../../src/presentation/camp/campScene";
import { CampScreen } from "../../../../src/presentation/camp/campScreen";
import type { CampScreenParts } from "../../../../src/presentation/camp/campScreen";
import { context, newCampaign, run, withLevels } from "../../support/fixtures";
import { LOOK, PICTURES, settle } from "./campFixtures";

const ctx = context();
const { screen: model } = strategicViewModel(withLevels(newCampaign(ctx), { "gaping-jaw": 1 }), ctx, { notice: null, busy: false }) as { screen: CampScreenModel };
const { screen: board } = strategicViewModel(run(newCampaign(ctx), { type: "goTo", phase: "board" }, ctx), ctx, { notice: null, busy: false }) as { screen: BoardScreenModel };
const JAW: CampTarget = { kind: "building", id: "gaping-jaw" };
const WIDE = 1280;
const NARROW = 390;

/** A view that only records what it is told. */
class RecordingScene implements CampScene {
  readonly element = document.createElement("div");
  readonly shown: CampSceneModel[] = [];
  readonly awake: boolean[] = [];
  disposed = false;
  /** The visits to its board: whether each was at once, and what says the viewer is there; null for a visit's end. */
  readonly visits: ({ readonly atOnce: boolean; readonly come: () => void } | null)[] = [];
  readonly board?: StandingBoard;
  readonly pick: (target: CampTarget) => void;
  private readonly first: CampTarget | null;

  constructor(kind: string, first: CampTarget | null, hasBoard: boolean, pick: (target: CampTarget) => void) {
    if (hasBoard) {
      this.board = {
        comeUp: (roomOf, atOnce) => {
          roomOf();
          return new Promise((come) => this.visits.push({ atOnce, come }));
        },
        goBack: () => this.visits.push(null),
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
let intents: Intent[];
let screen: CampScreen;
let element: HTMLElement;

function kind(id: string, more: { readonly wait?: Promise<void>; readonly first?: CampTarget; readonly board?: boolean } = {}): CampScreenParts["kinds"][number] {
  const maker: CampSceneMaker = (_setting, pick) => {
    const scene = new RecordingScene(id, more.first ?? null, more.board ?? false, pick);
    made.set(id, [...(made.get(id) ?? []), scene]);
    return scene;
  };
  return { id, name: id, load: () => (more.wait ?? Promise.resolve()).then(() => maker) };
}

function open(overrides: Partial<CampScreenParts> = {}, width = WIDE): void {
  screen = new CampScreen({ kinds: [kind("camp"), kind("band")], chosen: "camp", fallback: "band", remember: (id) => remembered.push(id), looks: { lookFor: () => LOOK }, pictures: PICTURES, ...overrides }, new ParchmentBoard(new Map()));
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
const card = () => element.querySelector(".camp-card");

beforeEach(() => {
  made = new Map();
  remembered = [];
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
    screen.render({ ...model, warbandType: "landsknechts" }, () => undefined);
    await settle();
    expect(first.disposed).toBe(true);
    expect(made.get("camp")).toHaveLength(2);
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
      expect(sceneOf("camp").visits.at(-1)).toBeNull();
      expect(element.querySelector(".quest-board")).toBeNull();
      // Whoever turned back on the way there is no longer coming.
      visit?.come();
      await settle();
      expect(element.classList.contains("reading")).toBe(false);
    });

    it("stands before the board at once when the game is opened there or comes back from the line-up", async () => {
      screen = new CampScreen({ kinds: withBoard(), chosen: "camp", fallback: "band", remember: () => undefined, looks: { lookFor: () => LOOK }, pictures: PICTURES }, new ParchmentBoard(new Map()));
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
