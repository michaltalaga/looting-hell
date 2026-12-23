// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Skirmish } from "../../../../src/application/battle/skirmish";
import { composeSkirmish } from "../../../../src/composition/composeSkirmish";
import type { WarbandType } from "../../../../src/domain/model/warband";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom";
import { DevPanel } from "../../../../src/presentation/battle/dev/devPanel";
import { modelPath } from "../../../../src/presentation/battle/modelCatalogue";
import type { ModelUrl } from "../../../../src/presentation/battle/modelCatalogue";
import { SkirmishScreen } from "../../../../src/presentation/battle/skirmishScreen";
import { LOOTING_HELL } from "../../../../src/themes/lootingHell/lootingHellTheme";
import { tinyFigure } from "../../admin/stage/tinyModels";
import { deathClipsOnly } from "../../../../src/presentation/battle/babylon/fallShow";
import { stillAir } from "../../../../src/presentation/battle/babylon/atmosphere/boardAtmosphere";
import { FlatSurfaces } from "../../../../src/presentation/battle/babylon/flatSurfaces";

const [MOB, COMPANY] = LOOTING_HELL.warbandTypes as [WarbandType, WarbandType];
const modelUrl: ModelUrl = (collection, id) => (collection === "bodies" ? modelPath(collection, id) : null);
const read = (url: string) => (url.startsWith("models/bodies/") ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file")));
/** The canvas's size in the tests: jsdom lays nothing out. */
const WIDTH = 800;
const HEIGHT = 600;
/** Canvas pixels that land on the board, a little below its middle. */
const ON_BOARD = { x: WIDTH / 2, y: HEIGHT / 2 + 100 };

let root: HTMLElement;
let screen: SkirmishScreen;
let skirmish: Skirmish;
let panel: DevPanel;
let inspectorOpens: () => Promise<void>;

beforeEach(async () => {
  root = document.createElement("div");
  document.body.append(root);
  screen = new SkirmishScreen(root, () => new NullEngine(), read, modelUrl, { surfaces: (scene) => new FlatSurfaces(scene), falls: deathClipsOnly, atmosphere: stillAir });
  skirmish = composeSkirmish({ view: screen, random: new SeededRandom(4), randomFor: (seed) => new SeededRandom(seed) });
  screen.connect(skirmish);
  skirmish.start();
  const canvas = root.querySelector("canvas") as HTMLCanvasElement;
  Object.defineProperty(canvas, "clientWidth", { value: WIDTH });
  Object.defineProperty(canvas, "clientHeight", { value: HEIGHT });
  inspectorOpens = () => Promise.resolve();
  panel = new DevPanel(root, screen, skirmish, () => inspectorOpens());
  for (let tries = 0; tries < 10 && root.querySelector(".skirmish")?.getAttribute("data-state") !== "ready"; tries += 1) {
    screen.frame(0.016);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
});

afterEach(() => {
  panel.dispose();
  screen.dispose();
});

const dev = () => root.querySelector('[data-testid="dev-panel"]') as HTMLElement;
const button = (name: string) => [...root.querySelectorAll("button")].find((candidate) => candidate.textContent === name) as HTMLButtonElement;
const field = <T extends HTMLElement>(label: string) => root.querySelector(`[aria-label="${label}"]`) as T;

function choose(label: string, text: string): void {
  const select = field<HTMLSelectElement>(label);
  const option = [...select.options].find((candidate) => candidate.textContent === text);
  if (!option) throw new Error(`no option "${text}" in ${label}`);
  select.value = option.value;
  select.dispatchEvent(new Event("change"));
}

function setValue(label: string, value: string, type = "input"): void {
  const input = field<HTMLInputElement>(label);
  input.value = value;
  input.dispatchEvent(new Event(type));
}

function clickBoard(): void {
  for (const type of ["pointerdown", "pointerup"]) {
    const event = new PointerEvent(type, { bubbles: true, button: 0, isPrimary: true });
    Object.defineProperty(event, "offsetX", { value: ON_BOARD.x });
    Object.defineProperty(event, "offsetY", { value: ON_BOARD.y });
    root.querySelector("canvas")!.dispatchEvent(event);
  }
}

describe("the dev panel", () => {
  it("stays hidden until the Dev button or the ` key opens it, and closes the same way", () => {
    expect(panel.isOpen).toBe(false);
    button("Dev").click();
    expect(panel.isOpen).toBe(true);
    expect(dev().classList.contains("hidden")).toBe(false);
    expect(button("Dev").getAttribute("aria-pressed")).toBe("true");
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "Backquote" }));
    expect(panel.isOpen).toBe(false);
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "Backquote" }));
    expect(panel.isOpen).toBe(true);
  });

  it("puts down any fighter of either side, or a prop turned as chosen, where the board is clicked, and takes props away", () => {
    panel.setOpen(true);
    const before = skirmish.state.board.pieces.length;
    choose("Put down on click", COMPANY.recruits[1]!.name);
    clickBoard();
    expect(skirmish.state.fighters).toMatchObject([{ sideId: "north", recruitId: COMPANY.recruits[1]!.id }]);
    const house = skirmish.props.find((prop) => prop.kind === "building")!;
    choose("Facing", "Facing east");
    choose("Put down on click", house.name);
    clickBoard();
    expect(skirmish.state.board.pieces.at(-1)).toMatchObject({ propId: house.id, turn: 1 });
    choose("Put down on click", "Take a prop away");
    clickBoard();
    expect(skirmish.state.board.pieces).toHaveLength(before);
    choose("Put down on click", "Nothing: choose and order fighters");
    expect(screen.boardTool).toBeNull();
  });

  it("stops putting things down once closed", () => {
    panel.setOpen(true);
    choose("Put down on click", MOB.recruits[0]!.name);
    panel.setOpen(false);
    expect(screen.boardTool).toBeNull();
  });

  it("keeps the tool chosen when a side's warband changes, unless it was that warband's fighter", () => {
    panel.setOpen(true);
    const crate = skirmish.props[0]!;
    choose("Put down on click", crate.name);
    skirmish.handle({ type: "chooseWarband", sideId: "north", warbandTypeId: MOB.id });
    panel.refresh();
    expect(field<HTMLSelectElement>("Put down on click").value).toBe(`prop:${crate.id}`);
    choose("Put down on click", MOB.recruits[0]!.name);
    expect(field<HTMLSelectElement>("Put down on click").value).toBe(`fighter:south:${MOB.recruits[0]!.id}`);
    skirmish.handle({ type: "chooseWarband", sideId: "south", warbandTypeId: COMPANY.id });
    panel.refresh();
    expect(field<HTMLSelectElement>("Put down on click").value).toBe("");
    expect(screen.boardTool).toBeNull();
  });

  it("changes the chosen fighter's stats", () => {
    skirmish.handle({ type: "addFighter", sideId: "south", recruitId: MOB.recruits[0]!.id });
    panel.setOpen(true);
    expect(root.querySelectorAll("[data-stat]")).toHaveLength(0);
    const fighter = skirmish.state.fighters[0]!;
    skirmish.handle({ type: "pointAtFighter", fighterId: fighter.id, add: false });
    panel.refresh();
    expect(root.querySelectorAll("[data-stat]")).toHaveLength(skirmish.stats.length);
    const stat = skirmish.stats[1]!;
    setValue(stat.label, String(fighter.stats[stat.id]! + 1), "change");
    expect(skirmish.state.fighters[0]!.stats[stat.id]).toBe(fighter.stats[stat.id]! + 1);
  });

  it("changes the light, the camera and the battle's speed", () => {
    panel.setOpen(true);
    setValue("Darkness", "95");
    setValue("Sky", "#112233");
    expect(screen.stage.mood).toMatchObject({ darkness: 95, sky: "#112233" });
    setValue("Field of view", "60");
    expect(screen.stage.fieldOfView).toBeCloseTo(Math.PI / 3);
    const beta = screen.stage.camera.beta;
    button("From above").click();
    expect(screen.stage.camera.beta).toBeLessThan(beta);
    button("Reset view").click();
    expect(screen.stage.camera.beta).toBe(beta);
    choose("Battle speed", "4×");
    expect(screen.timeScale).toBe(4);
  });

  it("closes to make room for Babylon's inspector once it opens, and says when it can't be loaded", async () => {
    panel.setOpen(true);
    inspectorOpens = () => Promise.reject(new Error("offline"));
    button("Babylon inspector").click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(root.querySelector(".dev-panel > [role=status]")?.textContent).not.toBe("");
    expect(panel.isOpen).toBe(true);
    inspectorOpens = () => Promise.resolve();
    button("Babylon inspector").click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(root.querySelector(".dev-panel > [role=status]")?.textContent).toBe("");
    expect(panel.isOpen).toBe(false);
  });

  it("leaves nothing behind once disposed", () => {
    panel.dispose();
    expect(dev()).toBeNull();
    expect(button("Dev")).toBeUndefined();
    document.dispatchEvent(new KeyboardEvent("keydown", { code: "Backquote" }));
    expect(panel.isOpen).toBe(false);
  });
});
