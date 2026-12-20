// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { previewMuster } from "../../../../src/application/queries";
import type { ComposedTactics } from "../../../../src/composition/composeTactics";
import { composeTactics } from "../../../../src/composition/composeTactics";
import type { BattleFighter } from "../../../../src/domain/battle/battleState";
import type { Point } from "../../../../src/domain/battle/point";
import type { BattleReport } from "../../../../src/domain/contracts/battleReport";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { deathClipsOnly } from "../../../../src/presentation/battle/babylon/fallShow";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import { TacticsScreen } from "../../../../src/presentation/battle/tactics/tacticsScreen";
import { tinyFigure } from "../../admin/stage/tinyModels";
import { context, mustered } from "../../support/fixtures";

/** Every body is the tiny figure; nothing else has a model, so props are stand-ins. */
const modelUrl: ModelUrl = (collection, id) => (collection === "bodies" ? modelPath(collection, id) : null);
const read = (url: string) => (url.startsWith("models/bodies/") ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file")));
const WIDTH = 800;
const HEIGHT = 600;

let root: HTMLElement;
let screen: TacticsScreen;
let tactics: ComposedTactics;
let reports: BattleReport[];

beforeEach(() => {
  root = document.createElement("div");
  document.body.append(root);
  screen = new TacticsScreen(root, () => new NullEngine(), read, modelUrl, { surfaces: (scene) => new FlatSurfaces(scene), falls: deathClipsOnly, atmosphere: stillAir });
  const ctx = context();
  reports = [];
  tactics = composeTactics({ roster: previewMuster(ctx, mustered(ctx)).roster, view: screen, random: new SeededRandom(5), finish: (report) => reports.push(report) });
  screen.connect(tactics);
  tactics.battle.start();
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  Object.defineProperty(canvas, "clientWidth", { value: WIDTH });
  Object.defineProperty(canvas, "clientHeight", { value: HEIGHT });
});

afterEach(() => {
  screen.dispose();
  root.remove();
});

const button = (name: string) => [...root.querySelectorAll("button")].find((candidate) => candidate.textContent === name) as HTMLButtonElement;
const canvas = () => root.querySelector("canvas") as HTMLCanvasElement;
const text = (testId: string) => root.querySelector(`[data-testid="${testId}"]`)?.textContent;

function click(x: number, y: number): void {
  for (const type of ["pointerdown", "pointerup"]) {
    const event = new MouseEvent(type, { bubbles: true, button: 0 });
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

  it("starts the battle, ends an activation by key, and leaves by the banner once the player retreats", () => {
    button("Set the rest down").click();
    button("Start the battle").click();
    expect(text("round")).toBe("Round 1");
    expect(text("turn")).toBe("Your turn");
    (root.querySelector(".tactics-chip") as HTMLButtonElement).click();
    canvas().dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", bubbles: true }));
    expect(tactics.battle.state.sideToAct).toBe("north");
    canvas().dispatchEvent(new KeyboardEvent("keydown", { code: "KeyZ", bubbles: true }));
    for (let frame = 0; frame < 300 && tactics.battle.state.sideToAct !== "south"; frame += 1) screen.frame(0.1);
    expect(text("turn")).toBe("Your turn");
    button("Retreat").click();
    expect(text("banner")).toContain("Defeat");
    button("Back to camp").click();
    expect(reports).toHaveLength(1);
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
    expect(text("strike-line")).toContain(first.name);
  });

  it("picks an enemy in sight by a click on it", () => {
    const pointAt = vi.spyOn(tactics.battle, "handle");
    button("Set the rest down").click();
    button("Start the battle").click();
    const seen = tactics.battle.shown.fighters.find((fighter) => fighter.sideId === "north");
    if (seen) {
      const spot = onScreen(seen.at);
      click(spot.x, spot.y - 20);
      expect(pointAt).toHaveBeenLastCalledWith({ type: "pointAtFighter", fighterId: seen.id });
    }
    click(-50, -50);
    screen.dispose();
    screen.frame(0.016);
  });
});
