import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureSlot } from "../camp/picture";
import { el } from "../dom/elements";
import { figureSvg } from "../games/figure";
import type { Likeness } from "../camp/road/campLook";
import type { AfterBattleView, AfterBattleViewMaker, Fought } from "./afterBattleView";
import { scarred } from "./scarred";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 120;
const DOWN: ReadonlySet<Fate> = new Set(["dead", "wounded"]);

/** Everybody side by side as pictures, the fallen first: for a browser that draws no 3D. */
export const bandInPictures: AfterBattleViewMaker = (setting, fought) => new BandInPictures(setting, fought);

class BandInPictures implements AfterBattleView {
  readonly element: HTMLElement;
  readonly opened = Promise.resolve();
  private readonly setting: CampSetting;
  private readonly places: ReadonlyMap<string, { readonly fought: Fought; readonly element: HTMLElement }>;

  constructor(setting: CampSetting, fought: readonly Fought[]) {
    this.setting = setting;
    const sorted = [...fought.filter(({ fell }) => fell), ...fought.filter(({ fell }) => !fell)];
    this.places = new Map(sorted.map((each) => [each.id, { fought: each, element: el("div", { className: "fought-place" }, this.pictureOf(each, each, each.fell), each.tag) }]));
    this.element = el("div", { className: "after-battle-view in-pictures", attrs: { "data-view": "pictures", "data-state": "ready" } }, ...[...this.places.values()].map(({ element }) => element));
  }

  awaitFate(fighterId: string): void {
    this.lookAtAll();
    this.places.get(fighterId)?.element.classList.add("looked-at");
  }

  showFate(fighterId: string, fate: Fate): void {
    const place = this.places.get(fighterId);
    if (!place) return;
    place.element.classList.add(`fate-${fate}`);
    if (!DOWN.has(fate)) place.element.firstElementChild?.replaceWith(this.pictureOf(place.fought, scarred(place.fought), false));
  }

  lookAtAll(): void {
    for (const { element } of this.places.values()) element.classList.remove("looked-at");
  }

  dispose(): void {
    this.element.remove();
  }

  private pictureOf({ figure }: Fought, likeness: Likeness, down: boolean): HTMLElement {
    const { look, pictures } = this.setting;
    return pictureSlot("fate-figure", (room) => pictures.fighter(look, likeness, down, room), () => figureSvg(figure, STAND_IN_HEIGHT));
  }
}
