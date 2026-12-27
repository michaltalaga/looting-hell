import { el } from "../dom/elements";
import { keepAllInSight } from "./allInSight";
import type { AllInSight } from "./allInSight";
import { isSameTarget } from "./campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SceneFighter } from "./campScene";
import { lineUpCard } from "./lineUpCard";

/** The narrowest a fighter's card may get so that the whole band is seen at once, in pixels. */
const LEAST_CARD_WIDTH = 104;

/** Stands in for the camp in a browser that draws no 3D: its buildings and its band laid out plainly, with everything to pick that the camp has but the missions' board. */
export const plainCampScene: CampSceneMaker = (setting, pick) => new PlainCampScene(setting, pick);

/** Something to pick, kept while what it tells stays the same, so that what the player looks at doesn't flicker. */
interface Pickable {
  readonly key: string;
  readonly target: CampTarget;
  readonly button: HTMLElement;
}

class PlainCampScene implements CampScene {
  readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly buildings = el("div", { className: "plain-buildings", attrs: { role: "group", "aria-label": "Buildings" } });
  private readonly band = el("div", { className: "line-up", attrs: { role: "group", "aria-label": "Band" } });
  private readonly sight: AllInSight;
  private pickables = new Map<string, Pickable>();

  constructor(setting: CampSetting, pick: (target: CampTarget) => void) {
    this.setting = setting;
    this.pick = pick;
    const room = el("div", { className: "plain-room" }, this.buildings, this.band);
    this.element = el("div", { className: "camp-scene plain", attrs: { "data-testid": "camp-scene", "data-scene": "plain" } }, room);
    this.sight = keepAllInSight(room, this.band, LEAST_CARD_WIDTH);
  }

  show(model: CampSceneModel): void {
    const buildings = model.buildings.map((building) => this.kept({ kind: "building", id: building.id }, building, (press) => buildingButton(building, press)));
    const band = [
      ...model.band.map((fighter) => this.kept({ kind: "fighter", id: fighter.id }, fighter, (press) => lineUpCard(this.setting, fighter, press))),
      this.kept({ kind: "hire" }, null, hireButton),
    ];
    const pickables = [...buildings, ...band];
    this.pickables = new Map(pickables.map((pickable) => [nameOf(pickable.target), pickable]));
    layOut(this.buildings, buildings);
    layOut(this.band, band);
    for (const { target, button } of pickables) {
      const chosen = isSameTarget(target, model.selected);
      button.classList.toggle("selected", chosen);
      button.setAttribute("aria-pressed", String(chosen));
    }
    this.sight.fit();
  }

  setShown(): void {
    // Nothing moves here, so there is nothing to rest.
  }

  dispose(): void {
    this.sight.dispose();
    this.element.remove();
  }

  /** The button there already, while it still tells the same. */
  private kept(target: CampTarget, told: SceneBuilding | SceneFighter | null, make: (press: () => void) => HTMLElement): Pickable {
    const key = JSON.stringify(told);
    const found = this.pickables.get(nameOf(target));
    return found?.key === key ? found : { key, target, button: make(() => this.pick(target)) };
  }
}

const nameOf = (target: CampTarget): string => ("id" in target ? `${target.kind} ${target.id}` : target.kind);

function layOut(group: HTMLElement, pickables: readonly Pickable[]): void {
  const isSame = pickables.length === group.children.length && pickables.every(({ button }, index) => button === group.children[index]);
  if (!isSame) group.replaceChildren(...pickables.map(({ button }) => button));
}

function buildingButton({ id, name, kindName, status, level, maxLevel, levelLabel }: SceneBuilding, press: () => void): HTMLElement {
  return el(
    "button",
    { className: `card plain-building status-${status}`, attrs: { type: "button", "data-plot": id, "data-focus": `plot:${id}`, "aria-label": name }, onClick: press },
    el("span", { className: "plain-name heading" }, name),
    el("span", { className: "muted small" }, kindName),
    el("span", { className: "pips", attrs: { "aria-hidden": "true" } }, ...Array.from({ length: maxLevel }, (_, index) => el("span", { className: index < level ? "pip pip-on" : "pip" }))),
    el("span", { className: "plain-state small" }, levelLabel),
  );
}

function hireButton(press: () => void): HTMLElement {
  return el(
    "button",
    { className: "camp-hire line-up-hire", attrs: { type: "button", "aria-label": "Hire a fighter", "data-focus": "hire" }, onClick: press },
    el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"),
    el("span", { className: "heading" }, "Hire"),
  );
}
