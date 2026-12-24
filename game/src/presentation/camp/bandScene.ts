import { el } from "../dom/elements";
import { keepAllInSight } from "./allInSight";
import type { AllInSight } from "./allInSight";
import { isSameTarget } from "./campScene";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneFighter } from "./campScene";
import { lineUpCard } from "./lineUpCard";

/** The narrowest a fighter's card may get so that the whole band is seen at once, in pixels. */
const LEAST_CARD_WIDTH = 104;

/** The whole band side by side, so that nobody has to be looked for: each fighter head to toe on a tall card, their name, level and wounds underneath, and a last card to hire on. */
export const bandScene: CampSceneMaker = (setting, pick) => new BandScene(setting, pick);

interface Card {
  readonly key: string;
  readonly target: CampTarget;
  readonly button: HTMLElement;
}

class BandScene implements CampScene {
  readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly row: HTMLElement;
  private readonly sight: AllInSight;
  private cards = new Map<string, Card>();

  constructor(setting: CampSetting, pick: (target: CampTarget) => void) {
    this.setting = setting;
    this.pick = pick;
    this.row = el("div", { className: "line-up", attrs: { role: "group", "aria-label": "Band" } });
    const room = el("div", { className: "sheet-free" }, this.row);
    this.element = el("div", { className: "camp-scene sheet", attrs: { "data-testid": "camp-scene", "data-scene": "band" } }, room);
    this.sight = keepAllInSight(room, this.row, LEAST_CARD_WIDTH);
  }

  show(model: CampSceneModel): void {
    const shown = [...model.band.map((fighter) => this.fighter(fighter)), ...(model.freePlaces > 0 ? [this.hire()] : [])];
    this.cards = new Map(shown);
    const buttons = shown.map(([, { button }]) => button);
    // Cards that stay are left in place, so what the player looks at doesn't flicker.
    if (buttons.length !== this.row.children.length || buttons.some((button, index) => button !== this.row.children[index])) this.row.replaceChildren(...buttons);
    for (const { target, button } of this.cards.values()) {
      const chosen = isSameTarget(target, model.selected);
      button.classList.toggle("selected", chosen);
      button.setAttribute("aria-pressed", String(chosen));
    }
    this.sight.fit();
  }

  setShown(): void {
    // Nothing moves here, so there is nothing to rest.
  }

  opensOn({ band, selected }: CampSceneModel): CampTarget | null {
    const first = band.find(({ figure }) => figure.leader) ?? band[0];
    if (selected?.kind === "fighter" || !first) return selected;
    return { kind: "fighter", id: first.id };
  }

  dispose(): void {
    this.sight.dispose();
    this.element.remove();
  }

  /** A fighter's card: the one there already, while nothing on it has changed. */
  private fighter(fighter: SceneFighter): readonly [string, Card] {
    const key = JSON.stringify(fighter);
    const found = this.cards.get(fighter.id);
    if (found?.key === key) return [fighter.id, found];
    const { id } = fighter;
    const target: CampTarget = { kind: "fighter", id };
    const button = lineUpCard(this.setting, fighter, () => this.pick(target));
    return [id, { key, target, button }];
  }

  private hire(): readonly [string, Card] {
    const name = "hire";
    const found = this.cards.get(name);
    if (found) return [name, found];
    const target: CampTarget = { kind: "hire" };
    const button = el(
      "button",
      { className: "camp-hire line-up-hire", attrs: { type: "button", "aria-label": "Hire a fighter", "data-focus": "hire" }, onClick: () => this.pick(target) },
      el("span", { className: "hire-mark", attrs: { "aria-hidden": "true" } }, "+"),
      el("span", { className: "fell" }, "Hire"),
    );
    return [name, { key: name, target, button }];
  }
}
