// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChoiceOption } from "../../../../src/application/options/choiceOption";
import { figureOf } from "../../../../src/application/presenters/figures";
import type { Intent } from "../../../../src/application/view/intent";
import type { MissionNameModel } from "../../../../src/application/view/missionCardModel";
import type { ClientModel, CustomsModel } from "../../../../src/application/view/awaitingModel";
import type { AftermathScreenModel, FallenModel, Fate, GrowthModel, LootLineModel, RosterRowModel, VeteranModel } from "../../../../src/application/view/viewModel";
import type { AfterBattleMoment } from "../../../../src/presentation/afterBattle/afterBattleMoments";
import { AfterBattleScreen } from "../../../../src/presentation/afterBattle/afterBattleScreen";
import type { AfterBattleViewMaker, Fought, Haul, LootTold } from "../../../../src/presentation/afterBattle/afterBattleView";
import { bandInPictures } from "../../../../src/presentation/afterBattle/bandInPictures";
import type { TellingPace } from "../../../../src/presentation/afterBattle/tellingPaces";
import { TELLING_PACES } from "../../../../src/presentation/afterBattle/tellingPaces";
import { CampStyles } from "../../../../src/presentation/camp/campStyles";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";
import type { Child } from "../../../../src/presentation/ui/piece";
import { box } from "../../../../src/presentation/ui/pieces";
import { style, twoLooks } from "../camp/campFixtures";

/** Longer than the title stands, and than a fate is waited for or looked at, in milliseconds; and shorter than a fate is waited for, at the pace of one who hurries too. */
const A_WHILE = 5000;
const STILL_WAITING = 1000;
const A_MOMENT = 300;

const learnt = (levels: GrowthModel["levels"] = []): GrowthModel => ({ learnt: "+2", of: "experience", fills: [{ from: 0, to: 0.5 }, ...levels.map(() => ({ from: 0, to: 0.2 }))], levels });
const veteran = (id: string, growth: GrowthModel | null = learnt()): VeteranModel => ({ fighterId: id, recruitId: "rioter", lastingInjuries: [], name: `Fighter ${id}`, figure: figureOf(`Fighter ${id}`, { name: "Rioter", hireable: true }), growth });
const line = (lootId: string, funds: number, pieces = 1): LootLineModel => ({ lootId, isCoin: lootId === "coin", pieces, by: null, inBothArms: false, isPay: false, isTakenHome: false, name: lootId, detail: `${lootId} detail`, funds, amount: `+${funds}` });
const fallen = (id: string, fate: Fate): FallenModel => ({ ...veteran(id), fate, verdict: `${fate} verdict`, consequence: `${fate} consequence`, scar: fate === "scarred" ? "lost-eye" : null });
/** As the camp tells of them. */
const row = (fighter: VeteranModel): RosterRowModel => ({ ...fighter, typeId: fighter.recruitId, level: "", advances: 0, recovering: false, wounds: [], wage: "", owed: false, detail: "", progress: [], badge: null, action: null, statuses: [], dead: fighter.fighterId === "c", epitaph: null, facts: null });
const MODEL: AftermathScreenModel = {
  kind: "aftermath",
  battleId: "battle",
  warbandType: "mob",
  title: "Victory",
  mission: { missionId: "mill", name: "Rob the mill" },
  outcome: "won",
  summary: "Beat the millers after 3 rounds.",
  cards: ["a", "b", "c", "d", "e"].map((id) => row(veteran(id))),
  battlefield: null,
  abilities: [],
  underdog: "The weaker band.",
  fellLabel: "3 of 5 fell",
  discovery: null,
  succession: "Fighter e takes over",
  fallen: [{ ...fallen("c", "dead"), growth: null }, fallen("b", "wounded"), fallen("a", "recovered")],
  standing: [veteran("d"), veteran("e", learnt([{ label: "Level 2", gain: "+1 Toughness" }]))],
  loot: [line("coin", 60, 60), line("toe", 90)],
  client: null,
  customs: null,
  total: { label: "Gained", funds: 170, currency: "gold", ifNothing: "Nothing was carried off" },
  upkeepNote: "",
  details: { open: { label: "Details", intent: { type: "showDetails" }, enabled: true, reason: null }, close: { label: "Close", intent: { type: "closeDetails" }, enabled: true, reason: null }, isOpen: false },
  statistics: { label: "Statistics", intent: { type: "showStatistics", of: "last" }, enabled: true, reason: null },
  continue: { label: "Back", intent: { type: "enterCamp" }, enabled: true, reason: null },
  drolleries: [],
};

/** Whoever had a mission done that is paid with coin and a relic; and what the band carried out besides, which it sells. */
const CLIENT: ClientModel = { villagerId: "fence", name: "Lambrecht", trade: "Fence", waits: "Waits for the strongbox", verdict: "Takes the strongbox and pays", isServed: true, takes: { propId: "strongbox", broughtBy: "d" } };
/** Whoever sits at the desk of Hell's customs. */
const CUSTOMS: CustomsModel = { villagerId: "customs-devil", name: "Balthasar", trade: "Customs", waits: "Waits", asks: "Anything?", verdict: "Stamped" };
const SPECIAL: AftermathScreenModel = {
  ...MODEL,
  fallen: [],
  client: CLIENT,
  loot: [{ ...line("coin", 60, 60), isPay: true }, { ...line("toe", 90), isPay: true }, { ...line("painting", 120), by: "e", inBothArms: true }],
  total: { ...MODEL.total, funds: 270 },
};

let told: string[];
let shown: readonly Fought[];
let hauled: Haul;
let moments: AfterBattleMoment[];
/** What the player asked for on it. */
let asked: Intent[];
/** The game's look, 3D at first. */
let look: ReturnType<typeof twoLooks>;
let pace: ChoiceOption<TellingPace>;
let screen: AfterBattleScreen;
let page: HTMLElement;

/** A view that writes down what it is told, and lays out the tags; what it acts out takes it no time. */
const written: AfterBattleViewMaker = (_setting, fought, haul) => {
  shown = fought;
  hauled = haul;
  const parts = [...haul.pay, ...haul.finds];
  const piece = box({}, parts.length > 0 && haul.sum, haul.client?.tag, haul.customs?.tag, ...fought.flatMap(({ over }) => [over.tag, over.covering]));
  const tell = (what: string) => {
    told.push(what);
    return Promise.resolve();
  };
  return {
    piece,
    opened: Promise.resolve(),
    awaitFate: (id) => tell(`await ${id}`),
    beat: () => undefined,
    showFate: (id, fate) => ({ worded: tell(`${id} ${fate}`), over: Promise.resolve() }),
    lookAtAll: () => void tell("all"),
    declare: (stamped) => {
      stamped();
      return tell("declared");
    },
    bringLoot: (loot) => {
      if (haul.client) loot.answered();
      for (const find of haul.finds) loot.thrownDown(find);
      for (const { spoil, share } of parts) for (const half of [share / 2, share / 2]) loot.landed(spoil, half);
      return tell("loot");
    },
    raiseUp: (ids, rises) => {
      for (const id of ids) rises(id);
      return tell(`rise ${ids.join(" ")}`);
    },
    hurry: (times) => void tell(times > 1 ? "faster" : "as always"),
    finish: (fates) => void tell(`finish ${[...fates].map((fate) => fate.join(" ")).toSorted().join(", ")}`),
    dispose: () => void tell("gone"),
  };
};
/** Sheets with nothing on them but what they are given. */
const quests = {
  outcome: (mission: MissionNameModel | null, outcome: Child) => box({ name: "sheet" }, mission?.name ?? "no mission", outcome),
};
const open = async (model = MODEL, afterBattle = () => Promise.resolve(written)) => {
  const styles = new CampStyles([{ ...style("3d"), afterBattle }, { ...style("pixel"), afterBattle }], look);
  const surface = new PageSurface(page);
  screen = new AfterBattleScreen(model, { styles, standIn: bandInPictures, quests, announce: (moment) => moments.push(moment), pace, keyboard: surface }, (intent) => asked.push(intent));
  surface.show(screen.piece);
  await vi.advanceTimersByTimeAsync(A_WHILE);
  told = told.filter((what) => what !== "as always");
};
/** Asks what became of each of them, one after another, and lets it all be told. */
const askAll = async (ids: readonly string[]) => {
  for (const id of ids) {
    tag(id).click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
  }
  await vi.advanceTimersByTimeAsync(A_WHILE);
};
const tag = (id: string) => page.querySelector<HTMLButtonElement>(`button[data-fighter="${id}"]`) as HTMLButtonElement;
const button = (words: string) => [...page.querySelectorAll<HTMLButtonElement>("button")].find(({ textContent }) => textContent?.includes(words));
const phase = () => page.querySelector<HTMLElement>("[data-phase]")?.dataset["phase"];
/** What covers somebody in the picture, to be pointed at. */
const covering = (id: string) => page.querySelector<HTMLElement>(`[data-covers="fighter ${id}"]`) as HTMLElement;
/** The relic seen over the sum, by its picture. */
const relicSeen = () => page.querySelector(".takings-relic.landed img")?.getAttribute("src") ?? null;
const total = () => page.querySelector('[data-testid="aftermath-total"]')?.textContent;
/** The mission's sheet. */
const sheet = () => page.querySelector(".sheet") as HTMLElement;
const revealed = () => [...page.querySelectorAll<HTMLElement>("[data-fate]")].map(({ dataset }) => `${dataset["fighter"]} ${dataset["fate"]}`);

beforeEach(() => {
  vi.useFakeTimers();
  told = [];
  moments = [];
  asked = [];
  look = twoLooks();
  page = document.createElement("main");
  document.body.append(page);
  pace = new ChoiceOption({ read: () => null, write: () => undefined }, "pace", TELLING_PACES);
});
afterEach(() => {
  screen.dispose();
  page.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the screen after a battle", () => {
  it("shows everybody who fought and gives no fate away: not in words, in the order they lie in, nor by who leads now", async () => {
    await open();
    expect(shown.map(({ id, fell }) => `${id}${fell ? " fell" : ""}`)).toEqual(["a fell", "b fell", "c fell", "d", "e"]);
    expect(revealed()).toEqual([]);
    for (const secret of ["verdict", "consequence", "takes over", "dead", "Level 2", "170"]) expect(page.innerHTML).not.toContain(secret);
    expect(button("Back")).toBeUndefined();
    expect(told).toEqual([]);
    expect(moments).toEqual([{ type: "opened" }]);
  });

  it("tells one fate for each click: a comrade goes to see, the heart beats, it befalls them, and only then is it put into words", async () => {
    await open();
    tag("c").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(told).toEqual(["await c"]);
    expect(revealed()).toEqual([]);
    // Nobody else is asked after meanwhile.
    tag("b").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toEqual(["await c", "c dead", "all"]);
    expect(revealed()).toEqual(["c dead"]);
    expect(tag("c").textContent).toContain("dead verdict");
    expect(tag("b").textContent).not.toContain("verdict");
    const heard = moments.map(({ type }) => type);
    expect(heard.filter((type) => type === "heartBeats").length).toBeGreaterThan(1);
    expect(heard.filter((type, index) => type !== heard[index - 1])).toEqual(["opened", "heartBeats", "fateBefalls", "fateRevealed"]);
    // A fate already known isn't told again.
    tag("c").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toHaveLength(3);
  });

  it("lights up whoever can be clicked, and nobody else: a fallen one whose fate can be asked for, and everybody once all is known", async () => {
    const lit = () => shown.map(({ id }) => id).filter((id) => !covering(id).classList.contains("unlit"));
    await open();
    expect(lit()).toEqual(["a", "b", "c"]);
    covering("a").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(told).toEqual(["await a"]);
    expect(lit()).toEqual([]);
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(lit()).toEqual(["b", "c"]);
    await askAll(["b", "c"]);
    expect(phase()).toBe("known");
    expect(lit()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("opens the card of whoever is clicked once all is known, one at a time, and puts it away at a second click on them, one beside everybody or Escape", async () => {
    const card = () => page.querySelector("[data-fighter-card]")?.getAttribute("data-fighter-card") ?? null;
    const picked = () => shown.map(({ id }) => id).filter((id) => [tag(id), covering(id)].every(({ classList }) => classList.contains("selected")));
    await open();
    await askAll(["a", "b", "c"]);
    expect(card()).toBeNull();
    covering("d").click();
    expect([card(), picked()]).toEqual(["d", ["d"]]);
    tag("c").click();
    expect([card(), picked()]).toEqual(["c", ["c"]]);
    // It stays open as the game's look changes.
    look.choose("pixel");
    screen.redress();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect([card(), picked()]).toEqual(["c", ["c"]]);
    tag("c").click();
    expect([card(), picked()]).toEqual([null, []]);
    tag("a").click();
    page.querySelector<HTMLElement>(".after-battle-stage")?.click();
    expect(card()).toBeNull();
    tag("a").click();
    tag("a").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect([card(), picked()]).toEqual([null, []]);
  });

  it("tells on an open card what is told of the same battle now", async () => {
    await open();
    await askAll(["a", "b", "c"]);
    tag("c").click();
    const epitaph = () => page.querySelector('[data-testid="epitaph"]')?.textContent ?? null;
    expect(epitaph()).toBeNull();
    screen.renew({ ...MODEL, cards: MODEL.cards.map((row) => ({ ...row, epitaph: row.fighterId === "c" ? "Was winning." : null })) });
    new PageSurface(page).show(screen.piece);
    expect(epitaph()).toBe("Was winning.");
  });

  /** How long it is from one beat of the heart to the next, before a fate befalls somebody and after it, in milliseconds. */
  const heartOver = async (id: string) => {
    const [before, after]: [number[], number[]] = [[], []];
    let [last, befell] = [0, false];
    tag(id).click();
    for (let ms = 0; ms < A_WHILE; ms += 10) {
      const known = moments.length;
      await vi.advanceTimersByTimeAsync(10);
      const now = moments.slice(known).map(({ type }) => type);
      if (now.includes("heartBeats") && ms > 0) {
        (befell ? after : before).push(ms - last);
        last = ms;
      }
      befell ||= now.includes("fateBefalls");
    }
    return { before, after };
  };

  it("has the heart race while a fate is awaited, stop as somebody dies, and calm down for one who lives", async () => {
    await open();
    const lives = await heartOver("a");
    expect(lives.before.length).toBeGreaterThan(1);
    expect(lives.before).toEqual(lives.before.toSorted((one, other) => other - one));
    expect(lives.after.length).toBeGreaterThan(1);
    expect(lives.after).toEqual(lives.after.toSorted((one, other) => one - other));
    const dies = await heartOver("c");
    expect(dies.before.length).toBeGreaterThan(1);
    expect(dies.after).toEqual([]);
  });

  it("looks at one who got up until they hold what fell from their hands again, however long that takes", async () => {
    let takesItUp: () => void = () => undefined;
    const slow: AfterBattleViewMaker = (...given) => {
      const view = written(...given);
      return { ...view, showFate: (id, fate) => ({ ...view.showFate(id, fate), over: new Promise((resolve) => (takesItUp = resolve)) }) };
    };
    await open(MODEL, () => Promise.resolve(slow));
    tag("a").click();
    await vi.advanceTimersByTimeAsync(A_WHILE * 2);
    expect(revealed()).toEqual(["a recovered"]);
    expect([phase(), told.at(-1)]).toEqual(["learnt", "a recovered"]);
    takesItUp();
    await vi.advanceTimersByTimeAsync(A_MOMENT);
    expect([phase(), told.at(-1)]).toEqual(["choosing", "all"]);
  });

  it("writes what came of the mission on its sheet from the beginning, and who leads now once all is known", async () => {
    await open();
    for (const said of ["Rob the mill", "Victory", "after 3 rounds", "3 of 5 fell"]) expect(sheet().textContent).toContain(said);
    expect(sheet().textContent).not.toContain("takes over");
    button("Skip")?.click();
    expect(sheet().textContent).toContain("Fighter e takes over");
  });

  it("asks after the next while the last is still looked at, without looking away in between", async () => {
    await open();
    tag("a").click();
    await vi.advanceTimersByTimeAsync(2500);
    expect(phase()).toBe("learnt");
    tag("b").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toEqual(["await a", "a recovered", "await b", "b wounded", "all"]);
  });

  it("goes on, once every fate is known, to the loot, what everybody learnt and who rose a level, and only then to the way back", async () => {
    await open();
    await askAll(["a", "b", "c"]);
    expect(told.slice(-3)).toEqual(["all", "loot", "rise e"]);
    expect(moments.map(({ type }) => type).slice(-7)).toEqual(["findThrownDown", "findThrownDown", "lootLands", "lootLands", "lootLands", "lootLands", "levelReached"]);
    expect(moments.filter((moment) => moment.type === "lootLands").map(({ isCoin }) => isCoin)).toEqual([true, true, false, false]);
    expect(phase()).toBe("known");
    expect(page.textContent).toContain("Fighter e takes over");
    expect(page.querySelector('[data-fighter="e"]')?.textContent).toContain("Level 2");
    expect(total()).toBe("170");
    button("Back")?.click();
    expect(asked).toEqual([MODEL.continue.intent]);
  });

  it("counts the loot as it lands, with what else the battle brought only once all of it has", async () => {
    let land: LootTold["landed"] = () => undefined;
    let landedAll: () => void = () => undefined;
    const slow: AfterBattleViewMaker = (...given) => ({
      ...written(...given),
      bringLoot: (loot) => {
        land = (spoil, share) => loot.landed(spoil, share);
        return new Promise((resolve) => (landedAll = resolve));
      },
    });
    await open({ ...SPECIAL, total: MODEL.total }, () => Promise.resolve(slow));
    expect(phase()).toBe("looting");
    expect(total()).toBe("0");
    land(0, 0.5);
    expect(total()).toBe("30");
    expect(relicSeen()).toBeNull();
    land(1, 1);
    expect(total()).toBe("120");
    // A relic they were paid with is seen, not named; nor is coin, which the sum's own sign says.
    expect(relicSeen()).toBe("toe.png");
    expect(page.querySelector('[data-testid="takings"]')?.textContent).toBe("120");
    landedAll();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(total()).toBe("170");
    expect(relicSeen()).toBeNull();
    // Told late of something that landed, it counts nothing twice.
    land(0, 0.5);
    expect(total()).toBe("170");
  });

  const client = () => page.querySelector<HTMLElement>('[data-testid="client"]');

  it("has whoever wanted the mission done wait there from the beginning, and say whether they pay only once they have heard of it", async () => {
    let hears: () => void = () => undefined;
    const slow: AfterBattleViewMaker = (...given) => ({
      ...written(...given),
      bringLoot: (loot) => {
        hears = () => loot.answered();
        return new Promise(() => undefined);
      },
    });
    await open(SPECIAL, () => Promise.resolve(slow));
    expect(client()?.textContent).toContain("Lambrecht");
    expect(client()?.textContent).toContain(CLIENT.waits);
    expect(client()?.textContent).not.toContain(CLIENT.verdict);
    hears();
    expect(client()?.textContent).toContain(CLIENT.verdict);
    expect(client()?.classList.contains("served")).toBe(true);
  });

  it("tells a player who won't wait what whoever wanted the mission done says, such as that they don't pay", async () => {
    await open({ ...SPECIAL, fallen: MODEL.fallen, client: { ...CLIENT, isServed: false, verdict: "Without the strongbox, no pay", takes: null } });
    button("Skip")?.click();
    expect(client()?.textContent).toContain("no pay");
    expect(client()?.classList.contains("refuses")).toBe(true);
  });

  it("gives the view what the client pays with apart from what the band has to sell, and is heard where that lands on the pile", async () => {
    await open(SPECIAL);
    expect(hauled.pay.map(({ lootId }) => lootId)).toEqual(["coin", "toe"]);
    expect(hauled.finds.map(({ lootId, by, inArms }) => ({ lootId, by, inArms }))).toEqual([{ lootId: "painting", by: "e", inArms: true }]);
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(moments.filter(({ type }) => type === "findThrownDown")).toEqual([{ type: "findThrownDown", isLarge: true }]);
    expect(total()).toBe("270");
  });

  const customs = () => page.querySelector<HTMLElement>('[data-testid="customs"]');

  it("has nothing declared to Hell's customs before any of the loot is seen, and shows it stamped only once it is", async () => {
    let stamps: () => void = () => undefined;
    const slow: AfterBattleViewMaker = (...given) => ({
      ...written(...given),
      declare: (stamped) => new Promise((resolve) => (stamps = () => {
        stamped();
        resolve();
      })),
    });
    await open({ ...SPECIAL, customs: CUSTOMS }, () => Promise.resolve(slow));
    expect(customs()?.textContent).toContain(CUSTOMS.waits);
    expect(told).not.toContain("loot");
    stamps();
    expect(customs()?.textContent).toContain(CUSTOMS.verdict);
    expect(customs()?.classList.contains("stamped")).toBe(true);
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(moments.map(({ type }) => type).indexOf("declarationStamped")).toBeLessThan(moments.map(({ type }) => type).indexOf("findThrownDown"));
    expect(told).toContain("loot");
  });

  it("asks nobody anything where there are no customs, and has it stamped at once for a player who won't wait", async () => {
    await open(SPECIAL);
    expect(customs()).toBeNull();
    expect(told).not.toContain("declared");
    await open({ ...SPECIAL, fallen: MODEL.fallen, customs: CUSTOMS });
    button("Skip")?.click();
    expect(customs()?.textContent).toContain(CUSTOMS.verdict);
    expect(moments.map(({ type }) => type)).not.toContain("declarationStamped");
  });

  it("tells all of it at once to a player who won't wait, whatever it was at", async () => {
    await open();
    tag("a").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    button("Skip")?.click();
    expect(phase()).toBe("known");
    expect(revealed().toSorted()).toEqual(["a recovered", "b wounded", "c dead"]);
    expect(total()).toBe("170");
    expect(page.querySelector('[data-fighter="e"]')?.textContent).toContain("Level 2");
    expect(told.at(-1)).toBe("finish a recovered, b wounded, c dead");
    // What was under way tells nothing more, and the heart is still.
    const before = [moments.length, told.length];
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect([moments.length, told.length]).toEqual(before);
    button("Back")?.click();
    expect(asked).toEqual([MODEL.continue.intent]);
  });

  it("goes faster for a player who asks for it, back to normal once they ask for that, and the next time as they had it last", async () => {
    await open();
    expect(button("Normal")?.getAttribute("aria-pressed")).toBe("true");
    button("Faster")?.click();
    expect(told).toEqual(["faster"]);
    expect(button("Faster")?.getAttribute("aria-pressed")).toBe("true");
    const wordsAfter = async (id: string) => {
      tag(id).click();
      let waited = 0;
      while (!revealed().some((fate) => fate.startsWith(id))) {
        await vi.advanceTimersByTimeAsync(A_MOMENT);
        waited += A_MOMENT;
      }
      await vi.advanceTimersByTimeAsync(A_WHILE);
      return waited;
    };
    const fast = await wordsAfter("a");
    button("Normal")?.click();
    expect(button("Normal")?.getAttribute("aria-pressed")).toBe("true");
    expect(button("Faster")?.getAttribute("aria-pressed")).toBe("false");
    expect(await wordsAfter("b")).toBeGreaterThan(fast);
    button("Faster")?.click();
    screen.dispose();
    told = [];
    await open();
    expect(told).toContain("faster");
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
    await vi.advanceTimersByTimeAsync(A_WHILE * 2);
    expect(document.activeElement).toBe(button("Back"));
  });

  it("goes straight to the loot when nobody fell, and says so where nothing was carried off", async () => {
    await open({ ...MODEL, fallen: [], loot: [], underdog: null, total: { ...MODEL.total, funds: 0 }, succession: null });
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(phase()).toBe("known");
    expect(page.querySelector('[data-testid="takings"]')?.textContent).toContain("Nothing was carried off");
  });

  it("says whom the band fetched, where that is all they went for", async () => {
    await open({ ...MODEL, fallen: [], loot: [], total: { ...MODEL.total, funds: 0, ifNothing: "Lijsbet is home" } });
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(page.querySelector('[data-testid="takings"]')?.textContent).toBe("Lijsbet is home");
    button("Back")?.click();
    expect(asked).toEqual([MODEL.continue.intent]);
  });

  it("neither counts anything nor calls it nothing where all that was won is a relic that somebody takes home", async () => {
    await open({ ...MODEL, fallen: [], loot: [{ ...line("toe", 0), isPay: true, isTakenHome: true }], underdog: null, total: { ...MODEL.total, funds: 0 }, succession: null });
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(phase()).toBe("known");
    expect(page.querySelector('[data-testid="takings"]')).toBeNull();
  });

  it("counts a bonus that came with no loot, as there is no chest to count it over", async () => {
    await open({ ...MODEL, fallen: [], loot: [], total: { ...MODEL.total, funds: 20 } });
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(page.querySelector(".after-battle-foot [data-testid='aftermath-total']")?.textContent).toBe("20");
  });

  it("offers all else there is to know once every fate is known, and not before", async () => {
    await open();
    expect(button("Details")).toBeUndefined();
    button("Skip")?.click();
    button("Details")?.click();
    expect(asked).toEqual([MODEL.details.open.intent]);
  });

  const refused = () => {
    throw new Error("no 3D here");
  };
  it.each([
    ["its code can't be had", () => Promise.reject(new Error("no code"))],
    ["3D can't be drawn", () => Promise.resolve<AfterBattleViewMaker>(refused)],
  ])("shows pictures where %s, and asks after the fallen there as well", async (_, afterBattle) => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await open(MODEL, afterBattle);
    const picture = (id: string) => tag(id).parentElement?.querySelector("img")?.getAttribute("src");
    expect(["a", "b", "c"].map(picture)).toEqual(["rioter-hurt.png", "rioter-hurt.png", "rioter-hurt.png"]);
    tag("a").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(page.querySelector(".looked-at img")).not.toBeNull();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(revealed()).toEqual(["a recovered"]);
    // Back on their feet.
    expect(picture("a")).toBe("rioter.png");
    button("Skip")?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(picture("c")).toBe("rioter-hurt.png");
    expect(total()).toBe("170");
  });

  it("draws everybody anew when the look changes, with what the player knows of them and whoever they wait to learn of", async () => {
    await open();
    tag("b").click();
    await vi.advanceTimersByTimeAsync(A_WHILE);
    tag("c").click();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    told = [];
    look.choose("pixel");
    screen.redress();
    await vi.advanceTimersByTimeAsync(STILL_WAITING);
    expect(told).toEqual(["gone", "as always", "await c"]);
    expect(shown.map(({ id, fate }) => `${id} ${fate}`)).toEqual(["a null", "b wounded", "c null", "d null", "e null"]);
    expect(revealed()).toEqual(["b wounded"]);
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told.slice(3)).toEqual(["c dead", "all"]);
    expect(phase()).toBe("choosing");
    // It opened once, and is still open.
    expect(moments.map(({ type }) => type).filter((type) => type === "opened" || type === "closed")).toEqual(["opened"]);
  });

  it("has all of it told when the look changes while the loot is brought, and shows it as it ended when it changes after that", async () => {
    const endless: AfterBattleViewMaker = (...given) => ({ ...written(...given), bringLoot: () => new Promise(() => undefined) });
    await open({ ...MODEL, fallen: [] }, () => Promise.resolve(endless));
    expect(phase()).toBe("looting");
    for (const id of ["pixel", "3d"]) {
      told = [];
      look.choose(id);
      screen.redress();
      await vi.advanceTimersByTimeAsync(A_WHILE);
      expect(told).toEqual(["gone", "as always", "finish "]);
      expect(phase()).toBe("known");
      expect(total()).toBe("170");
    }
    expect(moments.filter(({ type }) => type === "opened")).toHaveLength(1);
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
    expect(page.querySelectorAll(".after-battle-stage > div")).toHaveLength(1);
    expect(told).toEqual(["as always"]);
    screen.dispose();
    expect(told).toEqual(["as always", "gone"]);
  });

  it("tells nothing more once it is left", async () => {
    await open();
    tag("a").click();
    screen.dispose();
    const before = moments.length;
    await vi.advanceTimersByTimeAsync(A_WHILE);
    expect(told).toEqual(["await a", "gone"]);
    expect(moments).toHaveLength(before);
    expect(moments.at(-1)).toEqual({ type: "closed" });
    // Left before its view had loaded, it makes none.
    told = [];
    await open();
    screen.dispose();
    expect(told).toEqual(["gone"]);
  });
});
