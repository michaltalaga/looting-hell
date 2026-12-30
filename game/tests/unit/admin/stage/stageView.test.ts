// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModelStage } from "../../../../admin/stage/modelStage.ts";
import { StageView } from "../../../../admin/stage/stageView.ts";
import { FULL, pixelVersion } from "./fakeVersions.ts";
import { tinyFigure } from "./tinyModels.ts";

let view: StageView | null = null;
let host: HTMLElement;

afterEach(() => {
  view?.dispose();
  view = null;
  host.remove();
  vi.restoreAllMocks();
});

function opened(): StageView {
  host = document.createElement("div");
  document.body.append(host);
  view = new StageView(host, () => new NullEngine(), (url) => (url === "/figure.glb" ? Promise.resolve(tinyFigure()) : Promise.reject(new Error("no such file"))));
  return view;
}

const q = <E extends Element>(selector: string) => host.querySelector<E>(selector)!;
const buttons = () => [...host.querySelectorAll<HTMLButtonElement>('[role="group"][aria-label="Moves"] button')];
const moves = () => buttons().map((button) => button.textContent);
const moveButton = (label: string) => buttons().find((button) => button.textContent === label)!;
const making = () => buttons().filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.textContent);

describe("the stage on the page", () => {
  it("shows figures with their names, and a button for each move, the one they are making marked", async () => {
    await opened().show([{ model: "/figure.glb", label: "Hag" }], FULL);
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q(".stage").getAttribute("data-figures")).toBe("1");
    expect(q(".stage-moves").hasAttribute("hidden")).toBe(false);
    expect(moves()).toEqual(["Idle", "Walk"]);
    expect(making()).toEqual(["Idle"]);
    moveButton("Walk").click();
    expect(making()).toEqual(["Walk"]);
    await view!.show([{ model: "/figure.glb", label: "Hag" }, { model: "/figure.glb", label: "Brute" }], FULL);
    expect(making()).toEqual(["Walk"]);
  });

  it("shortens the button of another way of making a move, which still tells what it is", async () => {
    await opened().show([{ model: "/figure.glb", moves: [{ id: "idle", label: "Idle", clip: "idle" }, { id: "walk", label: "Idle, walking", short: "2", clip: "walk" }] }], FULL);
    expect(moves()).toEqual(["Idle", "2"]);
    expect(buttons().map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual(["Idle", "Idle, walking"]);
    moveButton("2").click();
    expect(making()).toEqual(["2"]);
  });

  it("says it shows them only once all of them can be drawn, and nothing of those others have replaced meanwhile", async () => {
    const drawable: (() => void)[] = [];
    vi.spyOn(ModelStage.prototype, "ready").mockImplementation(() => new Promise((resolve) => drawable.push(resolve)));
    const [first, second] = [opened().show([{ model: "/figure.glb" }], FULL), view!.show([{ model: "/figure.glb" }, { model: "/figure.glb" }], FULL)];
    await expect.poll(() => drawable).toHaveLength(1);
    await first;
    expect(q(".stage").getAttribute("data-state")).toBe("loading");
    const third = view!.show([{ model: "/figure.glb" }], FULL);
    drawable[0]!();
    await second;
    expect(q(".stage").getAttribute("data-state")).toBe("loading");
    await expect.poll(() => drawable).toHaveLength(2);
    drawable[1]!();
    await third;
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q(".stage").getAttribute("data-figures")).toBe("1");
  });

  it("puts the names over the figures as it draws them", async () => {
    await opened().show([{ model: "/figure.glb", label: "Hag" }, { model: "/figure.glb", label: "Brute" }], FULL);
    await new Promise((resolve) => setTimeout(resolve, 50));
    const labels = [...q(".stage-labels").children] as HTMLElement[];
    expect(labels.map((label) => label.textContent)).toEqual(["Hag", "Brute"]);
    // A spot that is no number is dropped from the style, and leaves the label in the corner.
    expect(labels.map((label) => label.style.transform)).not.toContain("");
    await view!.show([{ model: "/figure.glb", label: "Hag" }], FULL);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(q(".stage-labels").children).toHaveLength(1);
  });

  it("says which models couldn't be read, and when there is nothing to show", async () => {
    await opened().show([{ model: "/missing.glb" }], FULL);
    expect(q(".stage").getAttribute("data-state")).toBe("problems");
    expect(q('[data-testid="stage-status"]').textContent).toContain("/missing.glb");
    expect(q<HTMLElement>(".stage-moves").hidden).toBe(true);
    const showing = view!.show([], FULL);
    expect(q('[data-testid="stage-status"]').textContent).not.toBe("");
    await showing;
  });

  it("draws in the version asked for, and takes down the one before", async () => {
    const pixel = pixelVersion();
    await opened().show([{ model: "/figure.glb", label: "Hag" }], FULL);
    moveButton("Walk").click();
    await view!.show([{ model: "/figure.glb", label: "Hag" }], pixel);
    expect(q(".stage").getAttribute("data-version")).toBe("pixel");
    expect(pixel.told).toMatchObject({ standing: 1, dressed: ["body body", "body head"] });
    // Making the move the other was asked for.
    expect(making()).toEqual(["Walk"]);
    await expect.poll(() => pixel.told.drawn).toBeGreaterThan(0);
    await view!.show([{ model: "/figure.glb", label: "Hag" }], FULL);
    expect(q(".stage").getAttribute("data-version")).toBe("full");
    expect(pixel.told.standing).toBe(0);
  });

  it("lets what was asked for last have the say, however the ones before end", async () => {
    const pixel = pixelVersion();
    const older = opened().show([{ model: "/missing.glb" }], pixel);
    const newer = view!.show([{ model: "/figure.glb" }], FULL);
    await Promise.all([older, newer]);
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q(".stage").getAttribute("data-version")).toBe("full");
    expect(pixel.told.standing).toBe(0);
  });

  it("brings its camera back to the front at a click", async () => {
    await opened().show([{ model: "/figure.glb", label: "Hag" }], FULL);
    q<HTMLButtonElement>(".stage-reset").click();
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q<HTMLCanvasElement>("canvas").dataset["tip"]).toBeTruthy();
  });

  it("tells what part of a figure is pointed at and clicked, but not what is dragged over", async () => {
    // What is where is the model stage's to know; here the right half of the view is a hat.
    vi.spyOn(ModelStage.prototype, "partAt").mockImplementation((x) => (x > 50 ? "hat" : null));
    const told: (string | null)[] = [];
    await opened().show([{ model: "/figure.glb", label: "Hag" }], FULL);
    view!.listenForParts({ over: (part) => told.push(part), clicked: (part) => told.push(`clicked ${part}`) });
    let now = 1000;
    const point = (type: string, x: number, more: object = {}) => {
      const event = Object.assign(new Event(type), { offsetX: x, offsetY: 0, buttons: 0, button: 0, isPrimary: true, ...more });
      Object.defineProperty(event, "timeStamp", { value: now += 1000 });
      q("canvas").dispatchEvent(event);
    };
    point("pointermove", 80);
    point("pointermove", 90);
    expect(q("canvas").classList.contains("over-part")).toBe(true);
    point("pointermove", 10);
    expect(q("canvas").classList.contains("over-part")).toBe(false);
    expect(told.splice(0)).toEqual(["hat", null]);
    point("pointerdown", 80);
    point("pointerup", 80);
    point("pointerdown", 10);
    point("pointerup", 10);
    point("pointermove", 80, { buttons: 1 });
    expect(told.splice(0)).toEqual(["clicked hat"]);
    point("pointermove", 80);
    point("pointerleave", 80);
    expect(told).toEqual(["hat", null]);
  });

  it("draws nothing with an engine that is gone, however late the models of a view put away come", async () => {
    const engine = new NullEngine();
    const drawnWithNone = vi.spyOn(ModelStage.prototype, "render").mockImplementation(() => expect(engine.isDisposed).toBe(false));
    let arrive = () => {};
    host = document.createElement("div");
    const late = new StageView(host, () => engine, () => new Promise((resolve) => (arrive = () => resolve(tinyFigure()))));
    const shown = late.show([{ model: "/figure.glb" }], FULL);
    late.dispose();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(engine.isDisposed).toBe(false);
    arrive();
    await shown;
    expect(drawnWithNone).toHaveBeenCalled();
    await expect.poll(() => engine.isDisposed).toBe(true);
  });

  it("takes itself off the page when it is done", () => {
    opened().dispose();
    view = null;
    expect(host.querySelector(".stage")).toBeNull();
  });
});
