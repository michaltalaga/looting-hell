// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fighterStatuses } from "../../../../src/application/debug/fighterStatuses";
import { IMPROVEMENT_TOOLS } from "../../../../src/application/debug/improvementTools";
import { strategicViewModel } from "../../../../src/application/presenters/strategicViewModel";
import type { Intent } from "../../../../src/application/view/intent";
import type { MapScreenModel } from "../../../../src/application/view/mapScreenModel";
import type { BoardScreenModel, CampScreenModel, ImprovementCardModel, TearDownModel } from "../../../../src/application/view/viewModel";
import { PLAIN_VIEWS } from "../../../../src/composition/plainViews";
import { picturedCards } from "../../../../src/presentation/camp/campCards";
import type { CampListener, CampMoment } from "../../../../src/presentation/camp/campMoments";
import type { Line } from "../../../../src/presentation/speech/speech";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, Prompter, SheetsOver, StandingBoard } from "../../../../src/presentation/camp/campScene";
import type { CampScreenParts } from "../../../../src/presentation/camp/campScreen";
import { CampScreen } from "../../../../src/presentation/camp/campScreen";
import { Hiring } from "../../../../src/presentation/camp/hiring";
import { COMING_IN } from "../../../../src/presentation/camp/road/campView";
import type { SeenBandMemory } from "../../../../src/presentation/camp/road/seenBand";
import { NOTHING_SEEN } from "../../../../src/presentation/camp/road/seenBand";
import type { Whereabouts } from "../../../../src/presentation/camp/road/whereabouts";
import { OnPage } from "../../../../src/presentation/dom/ui/kinds/drawing";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import { card as cardPiece, drawing } from "../../../../src/presentation/ui/pieces";
import { context, newCampaign, run, withLevels } from "../../support/fixtures";
import { waysOn } from "../board/sheetFixtures";
import { campStyles, find, LOOK, PICTURES, placeFor, settle, twoLooks, whoIsIn } from "./campFixtures";

const ctx = context();
const campaign = withLevels(newCampaign(ctx), { "gaping-jaw": 1 });
const { screen: model } = strategicViewModel(campaign, ctx, { notice: null, busy: false }) as { screen: CampScreenModel };
const { screen: board } = strategicViewModel(run(newCampaign(ctx), { type: "goTo", phase: "board" }, ctx), ctx, { notice: null, busy: false }) as { screen: BoardScreenModel };
const { screen: map } = strategicViewModel(run(newCampaign(ctx), { type: "goTo", phase: "map" }, ctx), ctx, { notice: null, busy: false }) as { screen: MapScreenModel };
const JAW: CampTarget = { kind: "building", id: "gaping-jaw" };
const LEADER = { kind: "fighter", id: model.roster.find(({ recruitId }) => recruitId === "leader")?.fighterId ?? "" } as const satisfies CampTarget;

/** A camp that only records what it is told. */
class RecordingScene implements CampScene {
  readonly element = document.createElement("div");
  readonly piece = drawing(new OnPage(this.element));
  readonly setting: CampSetting;
  readonly whereabouts: Whereabouts;
  readonly shown: CampSceneModel[] = [];
  readonly awake: boolean[] = [];
  disposed = false;
  /** The visits to its board: whether each was at once, the sheets laid over it, and what says the viewer is there, and back on the road once they leave. */
  readonly visits: { readonly atOnce: boolean; readonly sheets: SheetsOver; readonly come: () => void; back: (() => void) | null; leftAtOnce?: boolean }[] = [];
  readonly board?: StandingBoard;
  readonly pick: (target: CampTarget | null) => void;
  readonly hear: CampListener;
  /** What its villagers were asked to do; the smith alone does anything, and is free to until `isBusy`. */
  readonly prompts: string[] = [];
  isBusy = false;
  /** What was said there, and what says that the last of it is over. */
  readonly said: Line[] = [];
  fallSilent: () => void = () => undefined;
  readonly speech = {
    say: (lines: readonly Line[], over: () => void = () => undefined) => {
      this.said.push(...lines);
      this.fallSilent = over;
    },
  };
  readonly prompter: Prompter = {
    thingsToDo: (id) => (id === "smith" ? ["forge", "stir"] : []),
    ask: (id, what) => {
      this.prompts.push(`${id} ${what}`);
      return !this.isBusy;
    },
  };

  constructor(kind: string, setting: CampSetting, hasBoard: boolean, pick: (target: CampTarget | null) => void, whereabouts: Whereabouts, hear: CampListener) {
    this.setting = setting;
    this.whereabouts = whereabouts;
    this.hear = hear;
    if (hasBoard) {
      this.board = {
        comeUp: (sheets, atOnce) => {
          sheets.room();
          return new Promise((come) => this.visits.push({ atOnce, sheets, come, back: null }));
        },
        goBack: (atOnce) =>
          new Promise((back) => {
            const visit = this.visits.at(-1);
            if (visit) Object.assign(visit, { back, leftAtOnce: atOnce });
          }),
      };
    }
    this.element.dataset["scene"] = kind;
    this.pick = pick;
  }
  show(shown: CampSceneModel): void {
    this.shown.push(shown);
  }
  setShown(shown: boolean): void {
    this.awake.push(shown);
  }
  dispose(): void {
    this.disposed = true;
    this.element.remove();
  }
}

/** The camps made so far: the camp itself, and what stands in for it. */
let made: { readonly camp: RecordingScene[]; readonly standIn: RecordingScene[] };
/** The game's look, 3D at first. */
let look: ReturnType<typeof twoLooks>;
let intents: Intent[];
/** What the dice for show roll next; then nothing but 0. */
let dice: number[];
let moments: CampMoment[];
/** How often something was picked in the camp. */
const picked = () => moments.filter(({ type }) => type === "picked").length;
let page: PageSurface;
let screen: CampScreen;
let element: HTMLElement;

const recording = (kind: keyof typeof made, hasBoard = false): CampSceneMaker => (setting, pick, _sheets, whereabouts, hear) => {
  const scene = new RecordingScene(kind, setting, hasBoard, pick, whereabouts, hear);
  made[kind].push(scene);
  return scene;
};
/** The camp's styles, drawing the camp by the recording one unless told otherwise. */
const drawnBy = (camp: (styleId: string) => Promise<CampSceneMaker> = () => Promise.resolve(recording("camp"))) => campStyles({ look, camp });
const withBoard = () => drawnBy(() => Promise.resolve(recording("camp", true)));
const without3d = () => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  return drawnBy(() => Promise.reject(new Error("no WebGL")));
};

/** Makes a camp's screen, on no page yet. */
function make(overrides: Partial<CampScreenParts> = {}): void {
  const root = document.createElement("div");
  document.body.replaceChildren(root);
  page = new PageSurface(root);
  screen = new CampScreen({ styles: drawnBy(), standIns: { ...PLAIN_VIEWS, camp: recording("standIn") }, dice: { next: () => dice.shift() ?? 0 }, leisure: () => Promise.resolve(), hear: (moment) => moments.push(moment), ...overrides }, waysOn(), page);
}
/** Puts the screen on the page. */
function put(): void {
  page.show(screen.piece);
  element = document.querySelector<HTMLElement>("[data-testid=camp-screen]") as HTMLElement;
}
function open(overrides: Partial<CampScreenParts> = {}): void {
  make(overrides);
  screen.show(model, (intent) => intents.push(intent));
  put();
}

const sceneNow = (kind: keyof typeof made = "camp") => {
  const found = made[kind].at(-1);
  if (!found) throw new Error(`No ${kind} was made`);
  return found;
};
/** Changes the game's look, and has the screen drawn again as the view does then. */
const drawIn = (styleId: string, again = () => screen.show(model, (intent) => intents.push(intent))) => {
  look.choose(styleId);
  screen.redress();
  again();
};
const card = () => element.querySelector(".camp-card");

beforeEach(() => {
  made = { camp: [], standIn: [] };
  look = twoLooks();
  intents = [];
  dice = [];
  moments = [];
});

afterEach(() => {
  screen.dispose();
  page.remove();
  vi.restoreAllMocks();
});

describe("the camp screen", () => {
  it("shows the camp once it has loaded, and tells it what is in the camp", async () => {
    open();
    expect(element.textContent).toContain("Setting up camp");
    await settle();
    expect(element.textContent).not.toContain("Setting up camp");
    const [shown] = sceneNow().shown;
    expect(shown?.buildings.find(({ id }) => id === "gaping-jaw")).toMatchObject({ status: "built", level: 1 });
    expect(shown?.band.map(({ recruitId }) => recruitId)).toContain("leader");
    expect(made.standIn).toEqual([]);
  });

  it("has neither a logo nor buttons over it: what can be done here stands in the camp", async () => {
    open();
    await settle();
    expect(element.querySelector('img[alt="Looting Hell"]')).toBeNull();
    expect(element.querySelector("button")).toBeNull();
  });

  it("makes the camp again for another warband", async () => {
    open();
    await settle();
    const first = sceneNow();
    screen.show(model, () => undefined);
    expect(made.camp).toHaveLength(1);
    first.whereabouts.view = { ...COMING_IN, z: 12 };
    screen.show({ ...model, warbandType: "landsknechts" }, () => undefined);
    await settle();
    expect(first.disposed).toBe(true);
    expect(made.camp).toHaveLength(2);
    expect(sceneNow().whereabouts.view).toBeNull();
  });

  it("still knows how the buildings were seen last, and who was dead or hurt, once the player is back at camp, so what changed meanwhile is shown, but not another warband's", async () => {
    open();
    await settle();
    sceneNow().whereabouts.view = { ...COMING_IN, z: 12 };
    sceneNow().whereabouts.buildings.set("gaping-jaw", { level: 1, model: "/jaw-1.glb", over: "/empty.glb", share: 1 });
    const seen = sceneNow().whereabouts.seen.band = { fallen: { dead: new Set(["f1"]), hurt: new Set(["f2"]) }, battles: new Set(["b3"]) };
    screen.dispose();
    screen.show(model, () => undefined);
    await settle();
    expect(made.camp).toHaveLength(2);
    expect([sceneNow().whereabouts.view, sceneNow().whereabouts.buildings.get("gaping-jaw")?.level, sceneNow().whereabouts.seen.band]).toEqual([null, 1, seen]);
    screen.show({ ...model, warbandType: "landsknechts" }, () => undefined);
    await settle();
    expect([sceneNow().whereabouts.buildings.size, sceneNow().whereabouts.seen.band]).toEqual([0, null]);
  });

  it("knows what the player saw of the band before the page was loaded anew, and keeps what they see now for the next time", async () => {
    const seen: SeenBandMemory = { band: { fallen: { dead: new Set(["f1"]), hurt: new Set() }, battles: new Set(["b1"]) } };
    const before = seen.band;
    open({ seen });
    await settle();
    expect(sceneNow().whereabouts.seen.band).toBe(before);
    screen.dispose();
    screen.show(model, () => undefined);
    await settle();
    expect(sceneNow().whereabouts.seen.band).toBe(before);
    const now = sceneNow().whereabouts.seen.band = NOTHING_SEEN;
    expect(seen.band).toBe(now);
  });

  it("knows of a player who comes from a battle and never saw the camp that they have seen nobody home yet, but nothing of one who comes from elsewhere", async () => {
    open();
    await settle();
    expect(sceneNow().whereabouts.seen.band).toBeNull();
    screen.dispose();
    screen.show(model, () => undefined);
    await settle();
    expect(sceneNow().whereabouts.seen.band).toEqual(NOTHING_SEEN);
  });

  it("is drawn anew in another look, where the player was and with what was picked still picked", async () => {
    const styles = drawnBy();
    open({ styles });
    await settle();
    sceneNow().pick(LEADER);
    await settle();
    expect(card()?.querySelector("img")?.getAttribute("src")).toBe("leader.png");
    const before = sceneNow();
    before.whereabouts.view = { ...COMING_IN, z: 12 };
    drawIn("pixel");
    await settle();
    expect(before.disposed).toBe(true);
    expect(made.camp).toHaveLength(2);
    expect(await sceneNow().setting.pictures.weapon(LOOK, "ladle", placeFor())).toBe("pixels/ladle.png");
    expect(sceneNow().shown.at(-1)?.selected).toEqual(LEADER);
    expect(sceneNow().whereabouts.view).toEqual({ ...COMING_IN, z: 12 });
    expect(card()?.querySelector("img")?.getAttribute("src")).toBe("pixels/leader.png");
  });

  it("leaves things to chance anew at every visit, not whenever it is drawn anew", async () => {
    dice = [0.1, 0.2, 0.3, 0.4];
    const chances = () => made.camp.map(({ whereabouts }) => whereabouts.chance);
    open();
    await settle();
    drawIn("pixel");
    await settle();
    expect(chances()[0]).toBe(chances()[1]);
    screen.dispose();
    screen.show(model, () => undefined);
    await settle();
    screen.show({ ...model, warbandType: "landsknechts" }, () => undefined);
    await settle();
    expect(chances()).toHaveLength(4);
    expect(new Set(chances()).size).toBe(3);
  });

  it("drops a camp that finishes loading once the look has changed", async () => {
    let release = () => undefined as void;
    const slow = new Promise<void>((resolve) => {
      release = resolve;
    });
    open({ styles: drawnBy((styleId) => (styleId === "3d" ? slow.then(() => recording("camp")) : Promise.resolve(recording("camp")))) });
    drawIn("pixel");
    await settle();
    release();
    await settle();
    expect(made.camp).toHaveLength(1);
    expect(sceneNow().disposed).toBe(false);
  });

  it("drops a camp that finishes loading, or fails to, after it was left", async () => {
    let settleLoad: { readonly load: () => void; readonly fail: () => void } = { load: () => undefined, fail: () => undefined };
    const loading = () =>
      new Promise<CampSceneMaker>((resolve, reject) => {
        settleLoad = { load: () => resolve(recording("camp")), fail: () => reject(new Error("no WebGL")) };
      });
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    for (const end of ["load", "fail"] as const) {
      open({ styles: drawnBy(loading) });
      screen.dispose();
      settleLoad[end]();
      await settle();
    }
    expect(made).toEqual({ camp: [], standIn: [] });
  });

  it("shows what stands in for the camp where it can't be drawn, with a button for the missions, whose board isn't there to click", async () => {
    const toMissions = () => [...element.querySelectorAll("button")].find((button) => button.textContent === "Missions");
    open();
    await settle();
    expect(toMissions()).toBeUndefined();
    screen.dispose();
    open({ styles: without3d() });
    await settle();
    expect(console.warn).toHaveBeenCalledOnce();
    expect(sceneNow("standIn").element.isConnected).toBe(true);
    expect(sceneNow("standIn").shown.at(-1)?.buildings).toHaveLength(model.improvements.length);
    toMissions()?.click();
    expect(intents).toEqual([{ type: "goTo", phase: "board" }]);
  });

  it("shows what stands in for a camp that loads but can't be made", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const failing: CampSceneMaker = () => {
      throw new Error("no WebGL");
    };
    open({ styles: drawnBy(() => Promise.resolve(failing)) });
    await settle();
    expect(sceneNow("standIn").element.isConnected).toBe(true);
  });

  it("opens the card of what is picked in the camp, and closes it on Escape", async () => {
    open();
    await settle();
    sceneNow().pick(JAW);
    expect(card()?.getAttribute("data-improvement")).toBe("gaping-jaw");
    expect(sceneNow().shown.at(-1)?.selected).toEqual(JAW);
    sceneNow().pick(JAW);
    expect(card()).not.toBeNull();
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(card()).toBeNull();
    expect(sceneNow().shown.at(-1)?.selected).toBeNull();
  });

  it("tells what a notice at the gate demands and what of that the band has, at a click on it, until the player is done reading", async () => {
    const notice = { id: "tolls", heading: "Tolls", text: "Pay here.", papers: [{ name: "The stub", isHad: true }, { name: "The stamp", isHad: false }] };
    open();
    screen.show({ ...(strategicViewModel(campaign, ctx, { notice: null, busy: false }).screen as CampScreenModel), notices: [notice] }, (intent) => intents.push(intent));
    await settle();
    sceneNow().pick({ kind: "notice", id: "tolls" });
    const sheet = () => element.querySelector('[data-notice-sheet="tolls"]');
    for (const told of [notice.heading, notice.text]) expect(sheet()?.textContent).toContain(told);
    const [had, missing] = [...(sheet()?.querySelectorAll(".notice-paper") ?? [])];
    expect(had?.textContent).toContain("The stub");
    expect(had?.classList.contains("had")).toBe(true);
    expect(missing?.textContent).toContain("The stamp");
    expect(missing?.classList.contains("had")).toBe(false);
    element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(sheet()).toBeNull();
  });

  describe("a relic", () => {
    const TOE: CampTarget = { kind: "relic", id: "toe-of-st-servatius", building: "reliquary" };
    const pious = { ...campaign, warband: { ...campaign.warband, stash: [{ lootId: TOE.id, amount: 1 }] } };
    const keeping = (state: typeof campaign) => strategicViewModel(withLevels(state, { reliquary: 1 }), ctx, { notice: null, busy: false }).screen as CampScreenModel;
    const kept = keeping(pious).improvements.find(({ improvementId }) => improvementId === TOE.building)!.relics[0]!;
    const sheet = () => element.querySelector<HTMLElement>(`[data-relic-sheet="${TOE.id}"]`);
    const improvement = () => card()?.getAttribute("data-improvement");
    const escape = () => element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));

    beforeEach(async () => {
      open();
      screen.show(keeping(pious), (intent) => intents.push(intent));
      await settle();
      sceneNow().pick({ kind: "building", id: TOE.building });
      sceneNow().pick(TOE);
    });

    it("tells its story at a click, with its likeness and what it opens, in place of its building's card", () => {
      for (const told of [kept.name, kept.story, kept.opens]) expect(sheet()?.textContent).toContain(told);
      expect(sheet()?.querySelector(".quest-relic")).not.toBeNull();
      expect(card()).toBeNull();
      expect(sceneNow().shown.at(-1)?.selected).toEqual(TOE);
      expect(intents).toEqual([]);
    });

    it("leads back to its building's card, on Escape as by the cross, and only from there away", () => {
      for (const back of [escape, () => element.querySelector<HTMLButtonElement>(".card-close")?.click()]) {
        sceneNow().pick(TOE);
        back();
        expect(sheet()).toBeNull();
        expect(improvement()).toBe(TOE.building);
      }
      escape();
      expect(card()).toBeNull();
      expect(sceneNow().shown.at(-1)?.selected).toBeNull();
    });

    it("is among the cards whose pictures are had ready ahead", () => {
      const parts = { sheets: { page: () => cardPiece({}) }, hiring: new Hiring(() => undefined) };
      const sheetsAmong = (state: typeof campaign) => picturedCards(keeping(state), parts).map((make) => make({ look: LOOK, pictures: PICTURES }).marks?.["relic-sheet"]).filter(Boolean);
      expect(sheetsAmong(pious)).toEqual([TOE.id]);
      expect(sheetsAmong(campaign)).toEqual([]);
    });

    it("has nothing told of it any more once the band no longer has it", () => {
      screen.show(keeping(campaign), () => undefined);
      expect(sheet()).toBeNull();
    });
  });

  describe("what a stray has brought", () => {
    const FINDS = [find("horn"), find("goose")];
    const withFinds = { ...model, finds: FINDS };
    const sheet = () => element.querySelector<HTMLElement>("[data-find-sheet]");

    it("tells its story at a click on it where it lies, from which there is no way back but away", async () => {
      open();
      screen.show(withFinds, (intent) => intents.push(intent));
      await settle();
      sceneNow().pick({ kind: "find", id: "goose" });
      for (const told of ["The goose", "The story of the goose"]) expect(sheet()?.textContent).toContain(told);
      expect(sheet()?.querySelector(".quest-relic")).not.toBeNull();
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(sheet()).toBeNull();
      expect(card()).toBeNull();
    });

    it("is among the cards whose pictures are had ready ahead, all of it that may be brought", () => {
      const parts = { sheets: { page: () => cardPiece({}) }, hiring: new Hiring(() => undefined) };
      const sheets = picturedCards(withFinds, parts).map((made) => made({ look: LOOK, pictures: PICTURES }).marks?.["find-sheet"]).filter(Boolean);
      expect(sheets).toEqual(FINDS.map(({ id }) => id));
    });
  });

  describe("where fighters are hired", () => {
    const HIRE: CampTarget = { kind: "hire" };
    const recruit = (id: string) => element.querySelector<HTMLButtonElement>(`[data-recruit="${id}"]`);
    const named = (name: string) => [...element.querySelectorAll<HTMLButtonElement>(".camp-card button")].find(({ textContent }) => textContent.startsWith(name));
    const escape = () => (document.activeElement ?? element).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

    beforeEach(async () => {
      open();
      await settle();
      sceneNow().pick(HIRE);
    });

    it("lines up everybody there is to hire, each with their price and one icon of gold", () => {
      expect([...element.querySelectorAll("[data-recruit]")].map((found) => found.getAttribute("data-recruit"))).toEqual(model.hires.map(({ id }) => id));
      expect(card()?.querySelectorAll(".gold-icon")).toHaveLength(model.hires.length);
      expect(named("Hire"), "nobody is hired unseen").toBeUndefined();
    });

    it("opens somebody's card at a click, and hires them only from there, back among the others then", () => {
      recruit("hag")?.click();
      expect(intents).toEqual([]);
      const { facts } = model.hires.find(({ id }) => id === "hag")!.fighter;
      for (const told of [...facts!.stats.map(({ label, text }) => `${text}${label}`), ...facts!.weapons.flatMap(({ stats }) => stats.map(({ label, text }) => `${text}${label}`)), ...facts!.abilities.map(({ rule }) => rule)]) expect(card()?.textContent).toContain(told);
      expect(sceneNow().shown.at(-1)?.selected, "the place to hire at stays picked").toEqual(HIRE);
      named("Hire")?.click();
      expect(intents).toEqual([{ type: "hire", recruitId: "hag" }]);
      screen.show(model, (intent) => intents.push(intent));
      expect(recruit("hag")).not.toBeNull();
    });

    it("goes back to the others by the button and on Escape, the keyboard still where it was, and closes on the next Escape", () => {
      for (const back of [() => named("Back")?.click(), escape]) {
        recruit("brute")?.click();
        expect(document.activeElement, "a key held down hires nobody").toBe(named("Back"));
        back();
        expect(document.activeElement).toBe(recruit("brute"));
      }
      escape();
      expect(card()).toBeNull();
    });

    it("keeps to the one looked at while the camp changes, until they are no longer to be had or the player goes elsewhere", () => {
      const shown = () => card()?.getAttribute("aria-label");
      recruit("brute")?.click();
      screen.show({ ...model }, () => undefined);
      expect(shown()).toBe("Brute");
      screen.show({ ...model, hires: model.hires.filter(({ id }) => id !== "brute") }, () => undefined);
      expect(shown()).toBe("Hire");
      screen.show(model, () => undefined);
      expect(shown()).toBe("Hire");
      recruit("brute")?.click();
      sceneNow().pick(JAW);
      sceneNow().pick(HIRE);
      expect(shown()).toBe("Hire");
    });
  });

  it("tells of the board that counts missions without a death, for as long as it stands there", async () => {
    open();
    await settle();
    screen.show({ ...model, tally: { counts: "Without a death", count: 3, best: "Best: 5" } }, () => undefined);
    sceneNow().pick({ kind: "tally" });
    expect(card()?.textContent).toBe("Without a death3Best: 5");
    screen.show({ ...model, tally: null }, () => undefined);
    expect(card()).toBeNull();
  });

  describe("a villager who is picked", () => {
    const SMITH = { kind: "villager", id: "smith" } as const;
    const words = () => sceneNow().said.map(({ by, words }) => `${by}: ${words}`);
    const inHand = () => sceneNow().shown.at(-1)?.selected ?? null;
    const button = (label: string) => [...element.querySelectorAll<HTMLButtonElement>("button")].find(({ textContent }) => textContent === label);

    it("says something, something else each time, and is let go once it is said", async () => {
      open();
      await settle();
      sceneNow().pick(SMITH);
      expect(words()).toEqual(["smith: Hot today."]);
      expect(inHand()).toEqual(SMITH);
      expect(card()).toBeNull();
      expect(element.querySelector(".admin-tool")).toBeNull();
      // Whatever else changes in the camp has nobody say it again, nor leaves them off.
      screen.show(model, (intent) => intents.push(intent));
      expect(words()).toHaveLength(1);
      expect(inHand()).toEqual(SMITH);
      sceneNow().pick(SMITH);
      expect(words()).toEqual(["smith: Hot today.", "smith: Hotter tomorrow."]);
      sceneNow().fallSilent();
      expect(inHand()).toBeNull();
      expect(intents).toEqual([]);
    });

    it("leaves what else was picked meanwhile alone as they fall silent, and says nothing where nobody by that name lives", async () => {
      open();
      await settle();
      sceneNow().pick(SMITH);
      sceneNow().pick(LEADER);
      sceneNow().fallSilent();
      expect(card()).not.toBeNull();
      sceneNow().pick({ kind: "villager", id: "stranger" });
      expect(inHand()).toBeNull();
      expect(words()).toHaveLength(1);
    });

    it("is let go as the game's look changes, as what they said is gone with the old picture", async () => {
      open();
      await settle();
      sceneNow().pick(SMITH);
      screen.redress();
      screen.show(model, (intent) => intents.push(intent));
      await settle();
      expect(made.camp).toHaveLength(2);
      expect(inHand()).toBeNull();
    });

    it("does what they do at a click for whoever may ask, stays while they are asked, and says when they can't", async () => {
      const answer = () => element.querySelector(".debug-words")?.textContent;
      open();
      screen.show({ ...model, promptsVillagers: true }, (intent) => intents.push(intent));
      await settle();
      sceneNow().pick(SMITH);
      sceneNow().fallSilent();
      expect(inHand()).toEqual(SMITH);
      expect(element.querySelector(".admin-fold")).toBeNull();
      button("Animations")?.click();
      expect(element.querySelector(".admin-fold")).not.toBeNull();
      const before = answer();
      button("Stir")?.click();
      const goes = answer();
      button("Everything in turn")?.click();
      expect(sceneNow().prompts).toEqual(["smith stir", "smith everything"]);
      expect(words()).toHaveLength(1);
      sceneNow().isBusy = true;
      button("Beat hot iron")?.click();
      expect(new Set([before, goes, answer()]).size).toBe(3);
      // Nothing is offered for somebody who can't be asked for anything.
      sceneNow().pick({ kind: "villager", id: "porter" });
      expect(element.querySelector(".villager-tools")).toBeNull();
      sceneNow().fallSilent();
      expect(inHand()).toBeNull();
      expect(intents).toEqual([]);
    });
  });

  it("closes the card on a click beside everything in the camp, with a click's sound only where there is one to close", async () => {
    open();
    await settle();
    sceneNow().pick(null);
    expect(picked()).toBe(0);
    sceneNow().pick(LEADER);
    expect(card()).not.toBeNull();
    sceneNow().pick(null);
    expect(card()).toBeNull();
    expect(sceneNow().shown.at(-1)?.selected).toBeNull();
    expect(picked()).toBe(2);
    expect(intents).toEqual([]);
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
    let close: (() => void) | undefined;
    open({
      opensOn: target,
      typeEditor: {
        open: (warbandType, asked, onClosed) => {
          edited.push([warbandType, asked]);
          close = onClosed;
        },
      },
    });
    await settle();
    editButton()?.click();
    expect(edited).toEqual([[model.warbandType, fighter]]);
    // The camp isn't drawn while the editor covers it.
    expect(sceneNow().awake.at(-1)).toBe(false);
    close?.();
    expect(sceneNow().awake.at(-1)).toBe(true);
    sceneNow().pick(JAW);
    expect(editButton()).toBeUndefined();
  });

  it("tears a building down at a click on its card, and says what else goes with it when pointed at", async () => {
    const jaw = model.improvements.find(({ improvementId }) => improvementId === JAW.id) as ImprovementCardModel;
    const warned = { ...jaw, tearDown: { action: (jaw.tearDown as TearDownModel).action, warning: "The Reliquary is of no use without it." } };
    const button = () => [...element.querySelectorAll<HTMLButtonElement>(".camp-card .card-foot button")].find(({ textContent }) => textContent.startsWith("Tear down"));
    open({ opensOn: JAW });
    await settle();
    expect(button()?.hasAttribute("data-tip")).toBe(false);
    button()?.click();
    expect(intents).toEqual([{ type: "tearDown", improvementId: JAW.id }]);
    expect(element.querySelector(".admin-tool")).toBeNull();
    screen.show({ ...model, improvements: model.improvements.map((card) => (card === jaw ? warned : card)) }, (intent) => intents.push(intent));
    expect(button()?.dataset["tip"]).toBe(warned.tearDown.warning);
    sceneNow().pick({ kind: "building", id: "bell-of-alarms" });
    expect(card()).not.toBeNull();
    expect(button(), "nothing is built there").toBeUndefined();
  });

  it("has a building gone at a click for whoever may", async () => {
    const { screen: tester } = strategicViewModel(campaign, ctx, { notice: null, busy: false }, { improvementTools: IMPROVEMENT_TOOLS }) as { screen: CampScreenModel };
    open({ opensOn: JAW });
    await settle();
    screen.show(tester, (intent) => intents.push(intent));
    element.querySelector<HTMLButtonElement>(".camp-card .admin-tool")?.click();
    expect(intents).toEqual([{ type: "removeImprovement", improvementId: JAW.id }]);
  });

  it("folds debug mode's statuses away on a fighter's card, and once opened keeps them so through changes and other cards", async () => {
    const { screen: tester } = strategicViewModel(campaign, ctx, { notice: null, busy: false }, { statuses: fighterStatuses(ctx) }) as { screen: CampScreenModel };
    const toggle = () => element.querySelector<HTMLButtonElement>(".camp-card .admin-tool");
    const isOpen = () => element.querySelector(".camp-card .admin-fold") !== null;
    const emit = (intent: Intent) => intents.push(intent);
    open({ opensOn: LEADER });
    await settle();
    expect(toggle()).toBeNull();
    screen.show(tester, emit);
    expect(isOpen()).toBe(false);
    toggle()?.click();
    expect(isOpen()).toBe(true);
    screen.show(tester, emit);
    expect(isOpen()).toBe(true);
    expect(toggle()?.getAttribute("aria-expanded")).toBe("true");
    sceneNow().pick(JAW);
    sceneNow().pick(LEADER);
    expect(isOpen()).toBe(true);
    toggle()?.click();
    screen.show(tester, emit);
    expect(isOpen()).toBe(false);
  });

  it("changes a fighter's statuses once they are saved, not as they are chosen, and forgets those chosen for another fighter", async () => {
    const { screen: tester } = strategicViewModel(campaign, ctx, { notice: null, busy: false }, { statuses: fighterStatuses(ctx) }) as { screen: CampScreenModel };
    const status = (id: string) => element.querySelector<HTMLButtonElement>(`.camp-card [data-focus="status ${id}"]`);
    const lit = () => [...element.querySelectorAll('.camp-card .debug-choice[aria-pressed="true"]')].map((button) => button.getAttribute("data-focus")?.replace("status ", ""));
    const named = (label: string) => [...element.querySelectorAll<HTMLButtonElement>(".choices-save button")].find(({ textContent }) => textContent === label);
    const emit = (intent: Intent) => intents.push(intent);
    open({ opensOn: LEADER });
    await settle();
    screen.show(tester, emit);
    element.querySelector<HTMLButtonElement>(".camp-card .admin-tool")?.click();
    expect(named("Save")?.disabled).toBe(true);
    status("cracked-skull")?.click();
    status("lost-eye")?.click();
    // One wound at a time: the new one takes the place of the last.
    status("deep-wounds")?.click();
    expect(lit()).toEqual(["deep-wounds", "lost-eye"]);
    // Drawn anew, as after a notice, the choice still stands.
    screen.show(tester, emit);
    expect(lit()).toEqual(["deep-wounds", "lost-eye"]);
    expect(intents).toEqual([]);
    named("Save")?.click();
    expect(intents).toEqual([{ type: "setStatuses", fighterId: LEADER.id, statusIds: ["deep-wounds", "lost-eye"] }]);

    screen.show(tester, emit);
    status("dead")?.click();
    status("dead")?.click();
    expect(named("Save")?.disabled).toBe(true);
    status("dead")?.click();
    named("Discard")?.click();
    expect(lit()).toEqual([]);
    status("dead")?.click();
    sceneNow().pick({ kind: "fighter", id: tester.roster.find(({ fighterId }) => fighterId !== LEADER.id)?.fighterId ?? "" });
    expect(lit()).toEqual([]);
    sceneNow().pick(LEADER);
    expect(lit()).toEqual([]);
    expect(intents).toHaveLength(1);
  });

  describe("with the pictures of its cards had ready", () => {
    /** Whose pictures were asked for with no card open. */
    let foreseen: () => readonly string[];

    beforeEach(async () => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(60);
      const asked = vi.spyOn(PICTURES, "fighter");
      foreseen = () => asked.mock.calls.filter(([, , , room]) => room.isAhead && room.isWanted()).map(([, likeness]) => whoIsIn(likeness));
      open({ styles: withBoard() });
      await settle();
    });

    it("begins once the camp stands open, with everybody there is to hire, and goes on to the band", async () => {
      expect(element.dataset["cards"]).toBeUndefined();
      expect(foreseen()).toEqual([]);
      sceneNow().hear({ type: "opened" });
      await expect.poll(() => element.dataset["cards"]).toBe("ready");
      const hires = model.hires.map(({ fighter }) => fighter.recruitId);
      expect(foreseen().slice(0, hires.length)).toEqual(hires);
      expect(foreseen()).toEqual(expect.arrayContaining(model.roster.map(({ recruitId }) => recruitId)));
      expect(card()).toBeNull();
    });

    it("stops as the player goes elsewhere, and goes on once they are back", async () => {
      sceneNow().hear({ type: "opened" });
      await expect.poll(foreseen).not.toEqual([]);
      const leaving = [() => screen.showBoard(board, () => undefined), () => screen.showMap(map, () => undefined), () => screen.rest(), () => screen.redress()];
      for (const leave of leaving) {
        leave();
        expect(foreseen()).toEqual([]);
        screen.show(model, () => undefined);
        await settle();
        sceneNow().hear({ type: "opened" });
        await expect.poll(foreseen).not.toEqual([]);
      }
    });
  });

  it("leaves for the missions when their board is picked", async () => {
    open();
    await settle();
    sceneNow().pick({ kind: "missions" });
    expect(intents).toEqual([{ type: "goTo", phase: "board" }]);
    expect(card()).toBeNull();
  });

  describe("with the map of hell", () => {
    const emit = (intent: Intent) => intents.push(intent);
    const spreadOut = () => element.querySelectorAll<HTMLElement>(".hell-map");
    /** Nothing here is ever laid out, and so never changes its size. */
    beforeEach(() =>
      vi.stubGlobal(
        "ResizeObserver",
        class {
          observe(): void {}
          disconnect(): void {}
        },
      )
    );
    afterEach(() => vi.unstubAllGlobals());

    it("leaves for it when the gate of Hell is picked, where there is a hell to go to", async () => {
      open();
      await settle();
      expect(sceneNow().shown.at(-1)?.gate).toEqual({ name: model.gateName, leadsTo: model.toMap?.label });
      sceneNow().pick({ kind: "hell" });
      expect(intents).toEqual([{ type: "goTo", phase: "map" }]);
      screen.show({ ...model, toMap: null }, emit);
      expect(sceneNow().shown.at(-1)?.gate).toBeNull();
      sceneNow().pick({ kind: "hell" });
      expect(intents).toHaveLength(1);
    });

    it("has a button for it where the camp, and so its gate, can't be drawn", async () => {
      open({ styles: without3d() });
      await settle();
      element.querySelector<HTMLElement>(".camp-to-hell")?.click();
      expect(intents).toEqual([{ type: "goTo", phase: "map" }]);
    });

    it("lies over the camp, still looked at in the same place when drawn again, until the player is back in camp", async () => {
      open();
      await settle();
      screen.showMap(map, emit);
      expect(spreadOut()).toHaveLength(1);
      expect(spreadOut()[0]?.classList).toContain("arriving");
      expect(made.camp).toHaveLength(1);
      const [, second] = map.levels[0]?.districts ?? [];
      element.querySelector<HTMLElement>(`[data-district="${second?.districtId}"]`)?.click();
      await settle();
      screen.showMap(map, emit);
      await settle();
      expect(spreadOut()).toHaveLength(1);
      expect(spreadOut()[0]?.classList).not.toContain("arriving");
      expect(element.querySelector(".hell-map-told")?.textContent).toContain(second?.about);
      screen.show(model, emit);
      expect(spreadOut()).toHaveLength(0);
      expect(element.classList).not.toContain("mapped");
    });

    it("keeps the keyboard as it is drawn again without what had it, and never takes it from anything else", async () => {
      open();
      await settle();
      const elsewhere = document.createElement("button");
      document.body.append(elsewhere);
      const hasKeys = () => element.querySelector(".hell-map-place")?.contains(document.activeElement);
      screen.showMap(map, emit);
      await settle();
      expect(hasKeys()).toBe(true);
      element.querySelector<HTMLElement>("[data-district]")?.focus();
      screen.showMap({ ...map, levels: map.levels.map((level) => ({ ...level, districts: [] })) }, emit);
      await settle();
      expect(hasKeys()).toBe(true);
      elsewhere.focus();
      screen.showMap(map, emit);
      await settle();
      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });

    it("is left on Escape, as with its button, and asks for nothing more once it is gone", async () => {
      open();
      await settle();
      screen.showMap(map, emit);
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(intents).toEqual([{ type: "goTo", phase: "camp" }]);
      screen.show(model, emit);
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(intents).toHaveLength(1);
    });
  });

  describe("while the missions are read", () => {
    const emit = (intent: Intent) => intents.push(intent);
    const reading = () => element.querySelector<HTMLElement>(".quest-board")?.dataset["reading"];
    /** Has the player walk up to the board from the camp and stand before it. */
    const atTheBoard = async (heard: (intent: Intent) => void = emit) => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, heard);
      sceneNow().visits[0]?.come();
      await settle();
    };

    it("walks up to the board from the camp, and shows the sheets once there", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      expect(reading()).toBe("coming");
      const [visit] = sceneNow().visits;
      expect(visit?.atOnce).toBe(false);
      visit?.come();
      await settle();
      expect(reading()).toBe("there");
      expect(element.querySelectorAll("[data-mission]")).toHaveLength(board.missions.length);
      // Drawn again, as after a notice, the player is still there.
      screen.showBoard(board, emit);
      expect(reading()).toBe("there");
      expect(sceneNow().visits).toHaveLength(1);
      expect(element.querySelectorAll(".quest-board")).toHaveLength(1);
    });

    it("goes back to the camp on Escape, as with the button", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      expect(intents).toEqual([{ type: "goTo", phase: "camp" }]);
      const [visit] = sceneNow().visits;
      screen.show(model, emit);
      expect(visit?.back).not.toBeNull();
      expect(visit?.leftAtOnce).toBe(false);
      // Whoever turned back on the way there is no longer coming.
      visit?.come();
      await settle();
      expect(element.classList.contains("reading")).toBe(false);
      expect(reading()).toBe("leaving");
    });

    it("has the board picked in the camp meanwhile, as a building is that the player has walked up to", async () => {
      await atTheBoard();
      expect(sceneNow().shown.at(-1)?.selected).toEqual({ kind: "missions" });
      screen.show(model, emit);
      expect(sceneNow().shown.at(-1)?.selected).toBeNull();
      expect(card()).toBeNull();
    });

    it("goes back to the camp at a click beside the board, but not on its planks, nor before the player is there", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      sceneNow().pick(null);
      sceneNow().visits[0]?.come();
      await settle();
      sceneNow().pick({ kind: "missions" });
      expect(intents).toEqual([]);
      sceneNow().pick(null);
      expect(intents).toEqual([{ type: "goTo", phase: "camp" }]);
      expect(picked()).toBe(1);
    });

    it("puts away what lies open of a mission first, at a click on the planks or beside them", async () => {
      await atTheBoard();
      for (const target of [null, { kind: "missions" }] as const) {
        element.querySelector<HTMLElement>("[data-mission] button, .quest-open")?.click();
        expect(element.querySelectorAll(".quest-place.open")).toHaveLength(1);
        sceneNow().pick(target);
        expect(element.querySelectorAll(".quest-place.open")).toHaveLength(0);
      }
      expect(intents).toEqual([]);
    });

    it.each([JAW, LEADER])("leaves the board at once for something else picked in the camp round it, and shows its card ($kind)", async (target) => {
      await atTheBoard((intent) => {
        intents.push(intent);
        if (intent.type === "goTo" && intent.phase === "camp") screen.show(model, emit);
      });
      sceneNow().pick(target);
      expect(intents).toEqual([{ type: "goTo", phase: "camp" }]);
      expect(sceneNow().visits[0]?.leftAtOnce).toBe(false);
      expect(sceneNow().shown.at(-1)?.selected).toEqual(target);
      expect(card()).not.toBeNull();
      expect(element.classList.contains("reading")).toBe(false);
    });

    it("leaves straight for the map of hell, when its gate is picked behind the board", async () => {
      await atTheBoard();
      sceneNow().pick({ kind: "hell" });
      expect(intents).toEqual([{ type: "goTo", phase: "map" }]);
    });

    it("leaves the missions once the player steers away from the board, as with the button, and only once", async () => {
      await atTheBoard((intent) => {
        intents.push(intent);
        screen.show(model, emit);
      });
      const [visit] = sceneNow().visits;
      visit?.sheets.leave();
      visit?.sheets.leave();
      expect(intents).toEqual([{ type: "goTo", phase: "camp" }]);
      expect(reading()).toBe("leaving");
    });

    it("has the mouse steer over the sheets, however often they are laid out", async () => {
      await atTheBoard();
      const nearer = vi.fn();
      sceneNow().visits[0]?.sheets.over.steer({ drag: vi.fn(), nearer, look: vi.fn() });
      const turnWheel = () => element.querySelector(".quest-offer")?.dispatchEvent(new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true }));
      turnWheel();
      screen.showBoard(board, emit);
      turnWheel();
      expect(nearer).toHaveBeenCalledTimes(2);
    });

    it("has the sheets follow those on the board, there and back, and puts them away once back", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      const [visit] = sceneNow().visits;
      expect([visit?.sheets.follow([], 0), visit?.sheets.follow([], 1)]).toEqual([false, true]);
      visit?.come();
      await settle();
      screen.show(model, emit);
      expect(element.querySelector<HTMLElement>(".quest-board")?.inert).toBe(true);
      expect([visit?.sheets.follow([], 0.9), visit?.sheets.follow([], 0)]).toEqual([true, false]);
      visit?.back?.();
      await settle();
      expect(element.querySelector(".quest-board")).toBeNull();
    });

    it("takes the sheets on their way back away with the camp, when it is drawn anew in another look", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      sceneNow().visits[0]?.come();
      await settle();
      screen.show(model, emit);
      expect(reading()).toBe("leaving");
      drawIn("pixel");
      await settle();
      expect(element.querySelector(".quest-board")).toBeNull();
    });

    it("keeps the missions before whoever reads them as the look changes, on planks until the new camp has its board", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      sceneNow().visits[0]?.come();
      await settle();
      drawIn("pixel", () => screen.showBoard(board, emit));
      expect(reading()).toBe("planks");
      await settle();
      expect(made.camp).toHaveLength(2);
      const [visit] = sceneNow().visits;
      expect(visit?.atOnce).toBe(true);
      visit?.come();
      await settle();
      expect(reading()).toBe("there");
      expect(element.querySelectorAll(".quest-board")).toHaveLength(1);
    });

    it("shows one set of sheets to whoever turns round on the way back", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      const [first] = sceneNow().visits;
      first?.come();
      await settle();
      screen.show(model, emit);
      screen.showBoard(board, emit);
      first?.back?.();
      await settle();
      expect(element.querySelectorAll(".quest-board")).toHaveLength(1);
      expect(reading()).toBe("coming");
    });

    it("stands before the board at once when the game is opened there or comes back from the line-up", async () => {
      make({ styles: withBoard() });
      screen.showBoard(board, emit);
      put();
      // Painted planks stand in until the camp can be seen.
      expect(reading()).toBe("planks");
      await settle();
      expect(reading()).toBe("planks");
      const [visit] = sceneNow().visits;
      expect(visit?.atOnce).toBe(true);
      visit?.come();
      await settle();
      expect(reading()).toBe("there");
      screen.rest();
      expect(sceneNow().awake.at(-1)).toBe(false);
      screen.showBoard(board, emit);
      expect(sceneNow().awake.at(-1)).toBe(true);
      expect(made.camp).toHaveLength(1);
      expect(reading()).toBe("there");
    });

    it("is in the camp at once, with no missions in the way, when the player comes straight back from the line-up", async () => {
      open({ styles: withBoard() });
      await settle();
      screen.showBoard(board, emit);
      const [visit] = sceneNow().visits;
      visit?.come();
      await settle();
      screen.rest();
      page.show();
      screen.show(model, emit);
      put();
      expect(visit?.leftAtOnce).toBe(true);
      expect(element.querySelector(".quest-board")).toBeNull();
      expect(element.classList.contains("reading")).toBe(false);
      expect(sceneNow().awake.at(-1)).toBe(true);
    });

    it("lays the sheets on painted planks where no board stands", async () => {
      open({ styles: without3d() });
      await settle();
      screen.showBoard(board, emit);
      await settle();
      expect(reading()).toBe("planks");
    });
  });
});
