// @vitest-environment jsdom
import { NullEngine } from "@babylonjs/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StageView } from "../../../../admin/stage/stageView.ts";
import { tinyFigure } from "./tinyModels.ts";

let view: StageView | null = null;
let host: HTMLElement;

afterEach(() => {
  view?.dispose();
  view = null;
  host.remove();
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
    await opened().show([{ model: "/figure.glb", label: "Hag" }]);
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q(".stage").getAttribute("data-figures")).toBe("1");
    expect(q(".stage-moves").hasAttribute("hidden")).toBe(false);
    expect(moves()).toEqual(["Idle", "Walk"]);
    expect(making()).toEqual(["Idle"]);
    moveButton("Walk").click();
    expect(making()).toEqual(["Walk"]);
    await view!.show([{ model: "/figure.glb", label: "Hag" }, { model: "/figure.glb", label: "Brute" }]);
    expect(making()).toEqual(["Walk"]);
  });

  it("puts the names over the figures as it draws them", async () => {
    await opened().show([{ model: "/figure.glb", label: "Hag" }, { model: "/figure.glb", label: "Brute" }]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect([...q(".stage-labels").children].map((label) => label.textContent)).toEqual(["Hag", "Brute"]);
    await view!.show([{ model: "/figure.glb", label: "Hag" }]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(q(".stage-labels").children).toHaveLength(1);
  });

  it("says which models couldn't be read, and when there is nothing to show", async () => {
    await opened().show([{ model: "/missing.glb" }]);
    expect(q(".stage").getAttribute("data-state")).toBe("problems");
    expect(q('[data-testid="stage-status"]').textContent).toContain("/missing.glb");
    expect(q<HTMLElement>(".stage-moves").hidden).toBe(true);
    const showing = view!.show([]);
    expect(q('[data-testid="stage-status"]').textContent).not.toBe("");
    await showing;
  });

  it("draws in large square points while it is looked at as pixel art, and sharp again after", async () => {
    const engine = new NullEngine();
    let points = engine.getHardwareScalingLevel();
    // A null engine draws nothing, at no scale of its own: only what it is asked for is kept.
    vi.spyOn(engine, "setHardwareScalingLevel").mockImplementation((level) => (points = level));
    const sharp = points;
    host = document.createElement("div");
    document.body.append(host);
    view = new StageView(host, () => engine, () => Promise.resolve(tinyFigure()));
    await view.show([{ model: "/figure.glb" }], { pixelArt: true });
    expect(q(".stage").getAttribute("data-pixel-art")).toBe("true");
    expect(points).toBeGreaterThan(sharp);
    await view.show([{ model: "/figure.glb" }]);
    expect(q(".stage").getAttribute("data-pixel-art")).toBe("false");
    expect(points).toBe(sharp);
  });

  it("lets what was asked for last have the say, however the ones before end", async () => {
    const older = opened().show([{ model: "/missing.glb" }], { pixelArt: true });
    const newer = view!.show([{ model: "/figure.glb" }]);
    await Promise.all([older, newer]);
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q(".stage").getAttribute("data-pixel-art")).toBe("false");
  });

  it("brings its camera back to the front at a click", async () => {
    await opened().show([{ model: "/figure.glb", label: "Hag" }]);
    q<HTMLButtonElement>(".stage-reset").click();
    expect(q(".stage").getAttribute("data-state")).toBe("shown");
    expect(q<HTMLCanvasElement>("canvas").title).not.toBe("");
  });

  it("takes itself off the page when it is done", () => {
    opened().dispose();
    view = null;
    expect(host.querySelector(".stage")).toBeNull();
  });
});
