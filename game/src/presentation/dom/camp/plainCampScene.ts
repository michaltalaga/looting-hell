import { el } from "../elements";
import { OnPage } from "../ui/kinds/drawing";
import { PageSurface } from "../ui/pageSurface";
import { levelPips } from "../../ui/parts/levelPips";
import { hireMark, TO_HIRE } from "../../ui/parts/toHire";
import type { Piece, PieceOf } from "../../ui/piece";
import { drawing, line, pressable } from "../../ui/pieces";
import type { AllInSight } from "./allInSight";
import { keepAllInSight } from "./allInSight";
import type { CampScene, CampSceneMaker, CampSceneModel, CampSetting, CampTarget, SceneBuilding, SceneFighter } from "../../camp/campScene";
import { isSameTarget } from "../../camp/campScene";
import { lineUpCard } from "../../camp/lineUpCard";

/** The narrowest a fighter's card may get so that the whole band is seen at once, in pixels. */
const LEAST_CARD_WIDTH = 104;

/** Stands in for the camp in a browser that draws no 3D: its buildings and its band laid out plainly, with everything to pick that the camp has but the missions' board. */
export const plainCampScene: CampSceneMaker = (setting, pick) => new PlainCampScene(setting, pick);

/** What a click on something to pick does, and whether it is what the player picked. */
interface Picked {
  readonly press: () => void;
  readonly isOn: boolean;
}

class PlainCampScene implements CampScene {
  readonly piece: Piece;
  private readonly element: HTMLElement;
  private readonly setting: CampSetting;
  private readonly pick: (target: CampTarget) => void;
  private readonly buildings = el("div", { className: "plain-buildings", attrs: { role: "group", "aria-label": "Buildings" } });
  private readonly band = el("div", { className: "line-up", attrs: { role: "group", "aria-label": "Band" } });
  private readonly sight: AllInSight;
  private readonly buttons = { buildings: new PageSurface(this.buildings), band: new PageSurface(this.band) };

  constructor(setting: CampSetting, pick: (target: CampTarget) => void) {
    this.setting = setting;
    this.pick = pick;
    const room = el("div", { className: "plain-room" }, this.buildings, this.band);
    this.element = el("div", { className: "camp-scene plain", attrs: { "data-testid": "camp-scene", "data-scene": "plain" } }, room);
    this.piece = drawing(new OnPage(this.element));
    this.sight = keepAllInSight(room, this.band, LEAST_CARD_WIDTH);
  }

  show(model: CampSceneModel): void {
    const picked = (target: CampTarget): Picked => ({ press: () => this.pick(target), isOn: isSameTarget(target, model.selected) });
    this.buttons.buildings.show(...model.buildings.map((building) => buildingButton(building, picked({ kind: "building", id: building.id }))));
    this.buttons.band.show(...model.band.map((fighter) => this.fighterCard(fighter, picked({ kind: "fighter", id: fighter.id }))), hireButton(picked({ kind: "hire" })));
    this.sight.fit();
  }

  setShown(): void {
    // Nothing moves here, so there is nothing to rest.
  }

  dispose(): void {
    this.sight.dispose();
    this.element.remove();
  }

  private fighterCard(fighter: SceneFighter, picked: Picked): PieceOf<"button"> {
    return lineUpCard(this.setting, fighter, picked, selected(picked));
  }
}

const selected = ({ isOn }: Picked): string => (isOn ? "selected" : "");

const buildingButton = ({ id, name, kindName, status, level, maxLevel, levelLabel }: SceneBuilding, picked: Picked): PieceOf<"button"> =>
  pressable(
    { name: `card plain-building status-${status} ${selected(picked)}`, key: `plot:${id}`, label: name, marks: { plot: id }, ...picked },
    line({ name: "plain-name heading" }, name),
    line({ name: "muted small" }, kindName),
    levelPips(level, maxLevel),
    line({ name: "plain-state small" }, levelLabel),
  );

const hireButton = (picked: Picked): PieceOf<"button"> => pressable({ name: `camp-hire line-up-hire ${selected(picked)}`, key: "hire", label: TO_HIRE.label, ...picked }, hireMark(), line({ name: "heading" }, TO_HIRE.says));
