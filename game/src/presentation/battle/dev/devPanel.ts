import type { Skirmish } from "../../../application/battle/skirmish";
import type { SkirmishIntent } from "../../../application/battle/skirmishIntent";
import type { QuarterTurns } from "../../../domain/battle/board";
import type { BattleFighter } from "../../../domain/battle/battleState";
import type { Point } from "../../../domain/battle/point";
import type { Mood } from "../../../domain/model/battlefield";
import { el } from "../../dom/elements";
import type { SkirmishScreen } from "../skirmishScreen";
import "./dev.css";

/** How often the open panel catches up with the battle (the chosen fighter, the sides' warbands), in milliseconds. */
const REFRESH_MS = 250;
/** Battle speeds to choose from, against real time. */
const SPEEDS = [0.25, 0.5, 1, 2, 4];
/** The camera's field of view may range over this, in degrees. */
const FIELD_OF_VIEW = { min: 20, max: 90 } as const;
/** Which way a prop set down faces, by quarter turns from north. */
const FACINGS: readonly [QuarterTurns, string][] = [
  [0, "Facing north"],
  [1, "Facing east"],
  [2, "Facing south"],
  [3, "Facing west"],
];
/** The tool that leaves clicks on the board to choosing and ordering fighters. */
const NO_TOOL = "";
const REMOVE_TOOL = "remove";

/** Opens Babylon's inspector over the board. */
export type OpenInspector = () => Promise<void>;

/**
 * Tools for trying things out on a developer's own machine, never built into the game: put any
 * fighter or prop down where the board is clicked, take props away, change a chosen fighter's stats,
 * the light, the camera and the battle's speed, and open Babylon's inspector.
 */
export class DevPanel {
  private readonly screen: SkirmishScreen;
  private readonly skirmish: Skirmish;
  private readonly openInspector: OpenInspector;
  private readonly panel: HTMLElement;
  private readonly toggle: HTMLButtonElement;
  private readonly tool: HTMLSelectElement;
  private readonly facing: HTMLSelectElement;
  private readonly chosen: HTMLElement;
  private readonly light: HTMLElement;
  private readonly note: HTMLElement;
  private toolsKey = "";
  private chosenKey = "";
  private moodKey = "";
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly onKey = (event: KeyboardEvent) => {
    if (event.code === "Backquote") this.setOpen(!this.isOpen);
  };

  constructor(root: HTMLElement, screen: SkirmishScreen, skirmish: Skirmish, openInspector: OpenInspector) {
    this.screen = screen;
    this.skirmish = skirmish;
    this.openInspector = openInspector;
    this.tool = el("select", { attrs: { "aria-label": "Put down on click" }, onChange: () => this.chooseTool() });
    this.facing = el("select", { attrs: { "aria-label": "Facing" } }, ...FACINGS.map(([turn, label]) => el("option", { attrs: { value: String(turn) } }, label)));
    this.chosen = el("div", { className: "dev-chosen" });
    this.light = el("div", { className: "dev-light" });
    this.note = el("p", { className: "dev-note", attrs: { role: "status" } });
    this.panel = el(
      "aside",
      { className: "dev-panel hidden", attrs: { "data-testid": "dev-panel", "aria-label": "Dev tools" } },
      el("h3", {}, "Dev tools"),
      el("label", { className: "dev-row" }, "Click on the board puts down", this.tool, this.facing),
      el("h4", {}, "Chosen fighter"),
      this.chosen,
      el("h4", {}, "Light"),
      this.light,
      el("h4", {}, "Camera and speed"),
      this.cameraControls(),
      el("button", { className: "dev-button", attrs: { type: "button" }, onClick: () => void this.inspect() }, "Babylon inspector"),
      this.note,
    );
    this.toggle = el("button", { className: "dev-toggle", attrs: { type: "button", "aria-pressed": "false", title: "Dev tools (`)" }, onClick: () => this.setOpen(!this.isOpen) }, "Dev");
    root.append(this.panel, this.toggle);
    root.ownerDocument.addEventListener("keydown", this.onKey);
  }

  get isOpen(): boolean {
    return !this.panel.classList.contains("hidden");
  }

  setOpen(open: boolean): void {
    this.panel.classList.toggle("hidden", !open);
    this.toggle.setAttribute("aria-pressed", String(open));
    if (this.timer) clearInterval(this.timer);
    this.timer = open ? setInterval(() => this.refresh(), REFRESH_MS) : null;
    if (open) this.refresh();
    else this.screen.boardTool = null;
  }

  /** Catches up with the battle: the things to put down, the chosen fighter's stats and the board's light. */
  refresh(): void {
    const skirmish = this.skirmish;
    const sides = skirmish.state.sides.map((side) => ({ side, type: skirmish.sideWarband(side.id) }));
    const toolsKey = JSON.stringify([sides.map(({ side, type }) => [side.id, type.id]), skirmish.props.map((prop) => prop.id)]);
    if (toolsKey !== this.toolsKey) {
      this.toolsKey = toolsKey;
      const picked = this.tool.value;
      this.tool.replaceChildren(
        el("option", { attrs: { value: NO_TOOL } }, "Nothing: choose and order fighters"),
        ...sides.map(({ side, type }) => el("optgroup", { attrs: { label: `${side.name} (${side.id})` } }, ...type.recruits.map((recruit) => el("option", { attrs: { value: `fighter:${side.id}:${recruit.id}` } }, recruit.name)))),
        el("optgroup", { attrs: { label: "Props" } }, ...skirmish.props.map((prop) => el("option", { attrs: { value: `prop:${prop.id}` } }, prop.name))),
        el("option", { attrs: { value: REMOVE_TOOL } }, "Take a prop away"),
      );
      this.tool.value = [...this.tool.options].some((option) => option.value === picked) ? picked : NO_TOOL;
      this.chooseTool();
    }
    const fighter = skirmish.state.fighters.find((one) => skirmish.selection.has(one.id)) ?? null;
    const chosenKey = fighter ? `${fighter.id} ${JSON.stringify(fighter.stats)}` : "";
    if (chosenKey !== this.chosenKey) {
      this.chosenKey = chosenKey;
      this.chosen.replaceChildren(...(fighter ? this.statInputs(fighter) : [el("p", { className: "dev-note" }, "Choose a fighter to change its stats.")]));
    }
    const mood = this.screen.stage.mood;
    const moodKey = JSON.stringify(mood);
    if (mood && moodKey !== this.moodKey) {
      this.moodKey = moodKey;
      this.light.replaceChildren(...this.moodInputs(mood));
    }
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.panel.ownerDocument.removeEventListener("keydown", this.onKey);
    this.panel.remove();
    this.toggle.remove();
  }

  private emit(intent: SkirmishIntent): void {
    this.skirmish.handle(intent);
  }

  /** Points clicks on the board at the tool chosen, or back at choosing and ordering fighters. */
  private chooseTool(): void {
    const [kind, first, second] = this.tool.value.split(":");
    const turn = () => Number(this.facing.value) as QuarterTurns;
    const tools: Readonly<Record<string, ((at: Point) => void) | null>> = {
      fighter: (at) => this.emit({ type: "placeFighterAt", sideId: first ?? "", recruitId: second ?? "", at }),
      prop: (at) => this.emit({ type: "placePropAt", propId: first ?? "", at, turn: turn() }),
      [REMOVE_TOOL]: (at) => this.emit({ type: "removePropAt", at }),
    };
    this.screen.boardTool = tools[kind ?? ""] ?? null;
  }

  private statInputs(fighter: BattleFighter): HTMLElement[] {
    const inputs = this.skirmish.stats.map((stat) => {
      const input = el("input", { attrs: { type: "number", min: String(stat.min), max: String(stat.max), value: String(fighter.stats[stat.id] ?? 0), "aria-label": stat.label, "data-stat": stat.id } });
      input.addEventListener("change", () => this.emit({ type: "setStats", fighterId: fighter.id, stats: { ...fighter.stats, [stat.id]: Number(input.value) } }));
      return el("label", { className: "dev-stat" }, stat.label, input);
    });
    return [el("p", { className: "dev-note" }, fighter.name), el("div", { className: "dev-stats" }, ...inputs)];
  }

  private moodInputs(mood: Mood): HTMLElement[] {
    const darkness = el("input", { attrs: { type: "range", min: "0", max: "100", value: String(mood.darkness), "aria-label": "Darkness" } });
    const sky = el("input", { attrs: { type: "color", value: mood.sky, "aria-label": "Sky" } });
    const fog = el("input", { attrs: { type: "color", value: mood.fog, "aria-label": "Fog" } });
    const apply = () => this.screen.stage.setMood({ darkness: Number(darkness.value), sky: sky.value, fog: fog.value });
    for (const input of [darkness, sky, fog]) input.addEventListener("input", apply);
    return [el("label", { className: "dev-row" }, "Darkness", darkness), el("label", { className: "dev-row" }, "Sky", sky, "Fog", fog)];
  }

  private cameraControls(): HTMLElement {
    const stage = this.screen.stage;
    const degrees = Math.round((stage.fieldOfView * 180) / Math.PI);
    const fieldOfView = el("input", { attrs: { type: "range", min: String(FIELD_OF_VIEW.min), max: String(FIELD_OF_VIEW.max), value: String(degrees), "aria-label": "Field of view" } });
    fieldOfView.addEventListener("input", () => (stage.fieldOfView = (Number(fieldOfView.value) * Math.PI) / 180));
    const speed = el("select", { attrs: { "aria-label": "Battle speed" }, onChange: () => (this.screen.timeScale = Number(speed.value)) }, ...SPEEDS.map((value) => el("option", { attrs: { value: String(value) } }, `${value}×`)));
    speed.value = String(this.screen.timeScale);
    return el(
      "div",
      { className: "dev-camera" },
      el("label", { className: "dev-row" }, "Field of view", fieldOfView),
      el("div", { className: "dev-row" }, el("button", { className: "dev-button", attrs: { type: "button" }, onClick: () => stage.viewFromAbove() }, "From above"), el("button", { className: "dev-button", attrs: { type: "button" }, onClick: () => stage.resetView() }, "Reset view")),
      el("label", { className: "dev-row" }, "Battle speed", speed),
    );
  }

  private async inspect(): Promise<void> {
    this.note.textContent = "Loading Babylon's inspector…";
    try {
      await this.openInspector();
      this.note.textContent = "";
      this.setOpen(false);
    } catch {
      this.note.textContent = "Babylon's inspector couldn't be loaded: it is downloaded from the internet.";
    }
  }
}
