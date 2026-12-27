// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { previewMuster } from "../../../../src/application/queries";
import type { ComposedTactics, TacticsHost } from "../../../../src/composition/composeTactics";
import { composeTactics } from "../../../../src/composition/composeTactics";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import { isStanding } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { BattleReport } from "../../../../src/domain/contracts/battleReport";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { Spatter } from "../../../../src/presentation/battle/babylon/blood/spatter";
import { slabGround } from "../../../../src/presentation/battle/babylon/slabGround";
import { HexSpace } from "../../../../src/rules/battle/hexSpace";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import type { BoardLook } from "../../../../src/presentation/battle/boardLook";
import { figureOf } from "../../../../src/presentation/battle/fighterFigure";
import { GridBattleStage } from "../../../../src/presentation/battle/babylon/gridBattleStage";
import { TacticsScreen } from "../../../../src/presentation/battle/tactics/tacticsScreen";
import { tinyFigure } from "../../admin/stage/tinyModels";
import { context, mustered } from "../../support/fixtures";
import { repeatUntil } from "../../support/repeatUntil";

/** Every body is the tiny figure; nothing else has a model, so props are stand-ins. */
const modelUrl: ModelUrl = (collection, id) => (collection === "bodies" ? modelPath(collection, id) : null);
const read = (url: string) => (url.startsWith("models/bodies/") ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file")));
const lookNamed = (id: string): BoardLook => ({
  id,
  name: id,
  picture: null,
  stage: (engine) => new GridBattleStage(engine, read, modelUrl, { surfaces: (scene) => new FlatSurfaces(scene), ground: slabGround((board) => new HexSpace(board)), atmosphere: stillAir }),
  figureOf: ({ look, fitOf }) => (look ? figureOf(look, modelUrl, fitOf) : null),
});
const LOOKS = [lookNamed("plain"), lookNamed("other")];
const WIDTH = 800;
const HEIGHT = 600;

let root: HTMLElement;
let screen: TacticsScreen;
let tactics: ComposedTactics;
let reports: BattleReport[];

/** Opens a battle on a page of its own. */
function open(more: Partial<TacticsHost> = {}): void {
  root = document.createElement("div");
  document.body.append(root);
  screen = new TacticsScreen(root, () => new NullEngine(), LOOKS[0] as BoardLook);
  const ctx = context();
  reports = [];
  tactics = composeTactics({ roster: previewMuster(ctx, mustered(ctx)).roster, view: screen, random: new SeededRandom(5), finish: (report) => reports.push(report), ...more });
  screen.connect(tactics);
  tactics.battle.start();
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  Object.defineProperty(canvas, "clientWidth", { value: WIDTH });
  Object.defineProperty(canvas, "clientHeight", { value: HEIGHT });
}

function close(): void {
  screen.dispose();
  root.remove();
}

beforeEach(() => open());

afterEach(close);

const button = (name: string) => [...root.querySelectorAll("button")].find((candidate) => candidate.textContent === name) as HTMLButtonElement;
const canvas = () => root.querySelector("canvas") as HTMLCanvasElement;
const text = (testId: string) => root.querySelector(`[data-testid="${testId}"]`)?.textContent;

function click(x: number, y: number): void {
  for (const type of ["pointerdown", "pointerup"]) {
    const event = new PointerEvent(type, { bubbles: true, button: 0, isPrimary: true });
    Object.defineProperty(event, "offsetX", { value: x });
    Object.defineProperty(event, "offsetY", { value: y });
    canvas().dispatchEvent(event);
  }
}

/** Where the hex holding a spot on the board is on the canvas: below the spot's head height, where the ground there shows. */
function onScreen(at: Point): { x: number; y: number } {
  const [head] = screen.stage.screenSpots([{ ...tactics.battle.state.battle.fighters[0]!, at }], WIDTH, HEIGHT);
  if (!head) throw new Error("The spot isn't on the screen");
  for (let y = Math.max(0, Math.round(head.y)); y < HEIGHT; y += 1) {
    const ground = screen.stage.groundPoint(head.x, y, WIDTH, HEIGHT);
    if (ground && tactics.space.sameCell(ground, at)) return { x: head.x, y };
  }
  throw new Error("The spot isn't on the screen");
}

/** Has the next fighter do nothing, and what follows play out until it is the player's turn again; tells who it was. */
function passTurn(): string {
  const chip = root.querySelector(".tactics-chip.standing-ready") as HTMLButtonElement;
  const name = chip.querySelector(".chip-name")?.textContent ?? "";
  chip.click();
  button("End activation").click();
  for (let frame = 0; frame < 300 && text("turn") !== "Your turn"; frame += 1) screen.frame(0.1);
  return name;
}

async function untilReady(): Promise<void> {
  for (let tries = 0; tries < 10 && root.querySelector(".tactics")?.getAttribute("data-state") !== "ready"; tries += 1) {
    screen.frame(0.016);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  expect(root.querySelector(".tactics")?.getAttribute("data-state")).toBe("ready");
}

describe("the hex battle's screen", () => {
  it("opens on deployment: the round, the player's band to set down, and the actions of the moment", async () => {
    expect(root.querySelector(".tactics")?.getAttribute("data-phase")).toBe("deployment");
    expect(text("round")).toBe("Deployment");
    expect(root.querySelectorAll(".tactics-chip")).toHaveLength(tactics.battle.state.reserve.length);
    expect(button("Start the battle").disabled).toBe(true);
    expect(text("hint")).toContain("lit hex");
    await untilReady();
  });

  it("sets a fighter down where the board is clicked, and picks fighters from the panel", async () => {
    await untilReady();
    const reserve = tactics.battle.state.reserve.length;
    const spot = onScreen(tactics.battle.highlights.zone[0] as Point);
    click(spot.x, spot.y);
    expect(tactics.battle.state.reserve).toHaveLength(reserve - 1);
    const placed = tactics.battle.state.battle.fighters.find((fighter) => fighter.sideId === "south") as { id: string };
    (root.querySelector(`.tactics-chip[data-fighter="${placed.id}"]`) as HTMLButtonElement).click();
    expect([...tactics.battle.selection]).toEqual([placed.id]);
    screen.frame(0.016);
    expect(root.querySelectorAll('[data-testid="fighter-tag"]')).toHaveLength(1);
  });

  it("has everybody made ready from the start, enemies too, so that whoever comes on the board is there at once, in any look", async () => {
    const isExpecting = () => root.querySelector(".tactics")?.hasAttribute("data-expecting");
    const untilNobodyIsExpected = async () => {
      await untilReady();
      for (let frames = 0; frames < 200 && isExpecting(); frames += 1) {
        screen.frame(0.016);
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      expect(isExpecting()).toBe(false);
    };
    const expected = vi.spyOn(GridBattleStage.prototype, "expect");
    screen.offerLooks(LOOKS, () => {});
    (root.querySelector(".tray-button") as HTMLButtonElement).click();
    (root.querySelector('[data-look="other"]') as HTMLButtonElement).click();
    const { reserve, battle: { fighters } } = tactics.battle.state;
    const bodies = new Set([...reserve, ...fighters].map((fighter) => screen["figureOf"](fighter)?.body));
    expect(new Set(expected.mock.lastCall?.[0].map(({ body }) => body))).toEqual(bodies);
    expected.mockRestore();
    screen.frame(0.016);
    expect(isExpecting()).toBe(true);
    await untilNobodyIsExpected();
    button("Set the rest down").click();
    screen.frame(0.016);
    expect(root.querySelector(".tactics")?.getAttribute("data-state")).toBe("ready");
  });

  it("starts the battle, ends an activation by key, and leaves by the banner once the player retreats", () => {
    button("Set the rest down").click();
    button("Start the battle").click();
    expect(text("round")).toBe("Round 1");
    expect(text("turn")).toBe("Your turn");
    (root.querySelector(".tactics-chip") as HTMLButtonElement).click();
    canvas().dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", bubbles: true }));
    expect(tactics.battle.state.sideToAct).toBe("north");
    canvas().dispatchEvent(new KeyboardEvent("keydown", { code: "KeyZ", bubbles: true }));
    for (let frame = 0; frame < 300 && text("turn") !== "Your turn"; frame += 1) screen.frame(0.1);
    expect(text("turn")).toBe("Your turn");
    button("Retreat").click();
    expect(text("banner")).toContain("Defeat");
    button("Count the losses").click();
    expect(reports).toHaveLength(1);
  });

  it("shows the ground while left Alt is held, wherever on the page the last click was, each hex lit once", () => {
    button("Set the rest down").click();
    button("Start the battle").click();
    const chip = root.querySelector(".tactics-chip") as HTMLButtonElement;
    chip.click();
    const drawn = vi.spyOn(screen.stage, "drawCells");
    const litNow = () => {
      screen.frame(0.016);
      return drawn.mock.calls.at(-1)![1];
    };
    const lit = () => (screen.stage as GridBattleStage)["cells"]["fills"]!.mesh.thinInstanceCount;
    expect(litNow().open).toEqual([]);
    const { walks } = tactics.battle.highlights;
    expect(lit()).toBe(walks.length + 1);
    document.body.dispatchEvent(new KeyboardEvent("keydown", { code: "AltLeft", altKey: true, bubbles: true }));
    const { open, closed, acting } = litNow();
    expect(acting).not.toBeNull();
    expect(closed).toEqual(tactics.space.closed);
    expect(lit()).toBe(open.length + closed.length + 1);
    document.body.dispatchEvent(new KeyboardEvent("keyup", { code: "AltLeft", bubbles: true }));
    expect(litNow().open).toEqual([]);
    expect(lit()).toBe(walks.length + 1);
  });

  it("tags an enemy the fighter acting may strike with the chance each attack hits, and says what the strike did", () => {
    button("Set the rest down").click();
    button("Start the battle").click();
    const battle = tactics.battle;
    const first = battle.state.battle.fighters.find((fighter) => fighter.sideId === "south") as BattleFighter;
    const enemy = battle.state.battle.fighters.find((fighter) => fighter.sideId === "north") as BattleFighter;
    const next = tactics.space.neighbours(first.at).find((cell) => !battle.state.battle.fighters.some((one) => tactics.space.sameCell(one.at, cell))) as Point;
    const session = battle["deps"].session;
    session["current"] = { ...session.state, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map((one) => (one.id === enemy.id ? { ...one, at: next } : one)) } };
    (root.querySelector(`.tactics-chip[data-fighter="${first.id}"]`) as HTMLButtonElement).click();
    screen.frame(0.016);
    const odds = root.querySelector('[data-testid="hit-chance"]');
    expect(odds?.textContent).toMatch(/^\d+%$/);
    expect(odds?.getAttribute("title")).toContain("attacks");
    expect(root.querySelector('[data-testid="strike-line"]')).toBeNull();
    battle.handle({ type: "pointAtFighter", fighterId: enemy.id });
    expect(root.querySelector('[data-testid="strike-line"]')).toBeNull();
    const told = vi.spyOn(screen.stage, "announce");
    screen.frame(1);
    expect(text("strike-line")).toContain(first.name);
    // The board hears of it too, to show it; once the screen is closed, it no longer does.
    expect(told).toHaveBeenCalledWith(expect.objectContaining({ type: "struck", attackerId: first.id, defenderId: enemy.id }));
    told.mockClear();
    screen.dispose();
    battle.handle({ type: "retreat" });
    expect(battle.state.phase).toBe("over");
    expect(told).not.toHaveBeenCalled();
  });

  it("changes how the battle is drawn from the bar while it goes on, and remembers the look chosen", async () => {
    const remembered: string[] = [];
    screen.offerLooks(LOOKS, (id) => remembered.push(id));
    button("Set the rest down").click();
    await untilReady();
    const before = screen.stage;
    const placed = tactics.battle.state.battle.fighters.length;
    (root.querySelector(".tray-button") as HTMLButtonElement).click();
    (root.querySelector('[data-look="other"]') as HTMLButtonElement).click();
    expect(remembered).toEqual(["other"]);
    expect(screen.stage).not.toBe(before);
    screen.frame(0.016);
    expect(root.querySelector(".tactics")?.getAttribute("data-state")).toBe("loading");
    await untilReady();
    expect(tactics.battle.state.battle.fighters).toHaveLength(placed);
    expect(root.querySelector(".tray-name")?.textContent).toBe("other");
  });

  it("wears the look of the same name at once when others are offered, shown its board as it asks, the battle going on", async () => {
    button("Set the rest down").click();
    await untilReady();
    const { stage: before } = screen;
    const { board } = tactics.battle.shown;
    const night = { ...board, mood: { ...board.mood, darkness: 100 } };
    screen.offerLooks(LOOKS, () => {});
    expect(screen.stage).toBe(before);
    screen.offerLooks(LOOKS.map((look) => ({ ...look, boardAs: () => night })), () => {});
    expect(screen.stage).not.toBe(before);
    const drawn = vi.spyOn(screen.stage, "draw");
    screen.frame(0.016);
    expect(drawn.mock.calls.at(-1)?.[0].state.board).toBe(night);
    expect(tactics.battle.shown.board).toBe(board);
  });

  it("opens with a splash that the panels wait for, and then is the battle it would have been", async () => {
    screen.openWith({ place: "Rob the toll-gate", random: new SeededRandom(1), frames: { next: () => {} }, still: false });
    const opening = () => root.querySelector(".tactics")?.getAttribute("data-opening");
    expect(opening()).toBe("waiting");
    screen.frame(0.016);
    const start = screen.stage.sight;
    await untilReady();
    screen.frame(0.1);
    expect(opening()).toBe("battle");
    expect(screen.stage.sight).not.toEqual(start);
    (root.querySelector('[data-testid="battle-opening"]') as HTMLElement).click();
    screen.frame(0.1);
    expect(opening()).toBe("over");
    expect(screen.stage.sight?.yaw).toBeCloseTo(start?.yaw ?? NaN);
    expect(screen.stage.sight?.metresHigh).toBeCloseTo(start?.metresHigh ?? NaN);
    for (let frame = 0; frame < 20; frame += 1) screen.frame(0.1);
    expect(root.querySelector('[data-testid="battle-opening"]')).toBeNull();
    const spot = onScreen(tactics.battle.highlights.zone[0] as Point);
    click(spot.x, spot.y);
    expect(tactics.battle.state.battle.fighters.some((fighter) => fighter.sideId === "south")).toBe(true);
  });

  it("ends with the last fall, then its splash, then the banner, and is left through the dark", async () => {
    const heard: string[] = [];
    screen.endWith({ random: new SeededRandom(1), frames: { next: () => {} }, still: false, announce: ({ type }) => heard.push(type) });
    const ending = () => root.querySelector(".tactics")?.getAttribute("data-ending");
    button("Set the rest down").click();
    button("Start the battle").click();
    await untilReady();
    // One enemy is left, a wound from falling, beside a fighter of the player's who strikes too often to miss.
    const { battle } = tactics;
    const [first] = battle.state.battle.fighters.filter((fighter) => fighter.sideId === "south") as [BattleFighter];
    const [last] = battle.state.battle.fighters.filter((fighter) => fighter.sideId === "north") as [BattleFighter];
    const beside = tactics.space.neighbours(first.at).find((cell) => !battle.state.battle.fighters.some((one) => tactics.space.sameCell(one.at, cell))) as Point;
    const session = battle["deps"].session;
    const nearlyWon = (one: BattleFighter) => (one.sideId === "south" ? one : one.id === last.id ? { ...one, at: beside, woundsLeft: 1 } : { ...one, woundsLeft: 0, activity: "down" as const });
    const arms = { ...session.state.arms, [first.id]: (session.state.arms[first.id] ?? []).map((weapon) => ({ ...weapon, stats: { ...weapon.stats, attacks: 50 } })) };
    session["current"] = { ...session.state, arms, battle: { ...session.state.battle, fighters: session.state.battle.fighters.map(nearlyWon) } };
    battle.handle({ type: "chooseFighter", fighterId: first.id });
    battle.handle({ type: "pointAtFighter", fighterId: last.id });
    for (let frame = 0; frame < 20 && ending() !== "fall"; frame += 1) screen.frame(0.1);
    expect(battle.state.battle.winner).toBe("south");
    expect(ending()).toBe("fall");
    for (let frame = 0; frame < 25; frame += 1) screen.frame(0.1);
    expect(screen.stage.sight?.aim.x).toBeCloseTo(beside.x, 0);
    expect(screen.stage.sight?.aim.z).toBeCloseTo(beside.z, 0);
    for (let frame = 0; frame < 60 && ending() !== "told"; frame += 1) screen.frame(0.1);
    expect(ending()).toBe("told");
    button("Count the losses").click();
    expect(reports).toHaveLength(0);
    await expect.poll(() => reports).toHaveLength(1);
    expect(heard).toEqual(["lastFall", "victory", "leavingField"]);
  });

  it("has a battle ended as picked behind a wrench, where the player may, and waits while they pick", () => {
    expect(root.querySelector("[data-testid=end-battle] .admin-tool")).toBeNull();
    close();
    open({ injuries: context().ruleset.injuries });
    button("Set the rest down").click();
    button("Start the battle").click();
    const wrench = root.querySelector("[data-testid=end-battle] .admin-tool") as HTMLButtonElement;
    const clock = () => tactics.battle.state.battle.clock;
    screen.frame(0.1);
    wrench.click();
    const before = clock();
    screen.frame(0.1);
    expect(clock()).toBe(before);

    const lines = () => [...root.querySelectorAll<HTMLButtonElement>(".end-battle-fighter")];
    const choice = (name: string) => [...root.querySelectorAll<HTMLButtonElement>(".end-battle-fates .debug-choice")].find((each) => each.textContent === name);
    expect(lines()).toHaveLength(tactics.battle.state.battle.fighters.filter((fighter) => fighter.sideId === "south").length);
    expect(choice("Dead")).toBeUndefined();
    lines()[1]?.click();
    choice("Dead")?.click();
    expect(choice("Dead")?.getAttribute("aria-pressed")).toBe("true");
    expect(lines()[1]?.textContent).toContain("Dead");
    lines()[0]?.click();
    expect(lines().map((line) => line.getAttribute("aria-expanded")).filter((open) => open === "true")).toHaveLength(1);
    lines()[0]?.click();
    expect(choice("Dead")).toBeUndefined();
    button("Defeat").click();
    button("End the battle").click();
    expect(root.querySelector("[data-testid=end-battle] .admin-tool")).toBeNull();
    expect(text("banner")).toContain("Defeat");
    screen.frame(0.1);
    expect(clock()).toBeGreaterThan(before);
    button("Count the losses").click();
    expect(reports[0]?.fighters.map(({ takenOut }) => takenOut?.injuryId ?? null).filter((injury) => injury !== null)).toEqual(["dead"]);
  });

  describe("for a player who may go back", () => {
    beforeEach(() => {
      close();
      open({ goesBack: true });
    });

    const tray = () => root.querySelector<HTMLElement>(".history-tray");
    const wayBack = (label: string) => root.querySelector<HTMLButtonElement>(`.history-tray button[aria-label="${label}"]`)!;
    const spent = () => [...root.querySelectorAll(".tactics-chip.standing-spent .chip-name")].map((name) => name.textContent);
    it("takes a turn back from the hourglass, which closes, and offers the moment left", () => {
      button("Set the rest down").click();
      button("Start the battle").click();
      const [first, second] = [passTurn(), passTurn()];
      expect(spent()).toEqual([first, second]);
      root.querySelector<HTMLButtonElement>("[data-testid=history] .admin-tool")?.click();
      expect(tray()?.hidden).toBe(false);
      const clock = tactics.battle.state.battle.clock;
      screen.frame(0.1);
      expect(tactics.battle.state.battle.clock).toBe(clock);
      wayBack(`Go back: Before ${second} acted`).click();
      expect(tray()?.hidden).toBe(true);
      expect(spent()).toEqual([first]);
      expect(tray()?.querySelector(".history-undo")).not.toBeNull();
    });

    it("wipes the board clean of the blood that was spilt since", () => {
      button("Set the rest down").click();
      button("Start the battle").click();
      passTurn();
      const clean = vi.spyOn(Spatter.prototype, "clean");
      wayBack("Go back: Before the battle began").click();
      expect(clean).toHaveBeenCalled();
      expect(text("round")).toBe("Deployment");
    });

    it("takes back the end, its splash too, and tells it again when it comes again", () => {
      const heard: string[] = [];
      screen.endWith({ random: new SeededRandom(1), frames: { next: () => {} }, still: false, announce: ({ type }) => heard.push(type) });
      const ending = () => root.querySelector(".tactics")?.getAttribute("data-ending") ?? null;
      button("Set the rest down").click();
      button("Start the battle").click();
      for (const time of [1, 2]) {
        passTurn();
        button("Retreat").click();
        for (let frame = 0; frame < 80 && ending() !== "told"; frame += 1) screen.frame(0.1);
        expect(ending()).toBe("told");
        expect(heard.filter((type) => type === "defeat")).toHaveLength(time);
        button("Back to my last turn").click();
        expect(ending()).toBeNull();
        expect(root.querySelector('[data-testid="battle-ending"]')).toBeNull();
        expect(text("banner")).toBeUndefined();
        expect(text("turn")).toBe("Your turn");
      }
      expect(reports).toHaveLength(0);
    });
  });

  it("offers no way back otherwise", () => {
    expect(root.querySelector("[data-testid=history] .admin-tool")).toBeNull();
    button("Set the rest down").click();
    button("Start the battle").click();
    button("Retreat").click();
    expect(text("banner")).not.toContain("Back to my last turn");
  });

  it("picks an enemy in sight by a click on it", () => {
    const pointAt = vi.spyOn(tactics.battle, "handle");
    button("Set the rest down").click();
    button("Start the battle").click();
    const enemy = () => tactics.battle.shown.fighters.find((fighter) => fighter.sideId === "north" && isStanding(fighter));
    repeatUntil(() => enemy() !== undefined, passTurn, 30);
    const seen = enemy()!;
    const spot = onScreen(seen.at);
    click(spot.x, spot.y - 20);
    expect(pointAt).toHaveBeenLastCalledWith({ type: "pointAtFighter", fighterId: seen.id });
  });

  it("bears a click beside the board, and a frame after it was left", () => {
    expect(() => {
      click(-50, -50);
      screen.dispose();
      screen.frame(0.016);
    }).not.toThrow();
  });
});
