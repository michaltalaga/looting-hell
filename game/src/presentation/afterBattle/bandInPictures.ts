import type { Fate } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureOfPerson } from "../camp/pictured";
import type { Likeness } from "../camp/road/campLook";
import { el } from "../dom/elements";
import { elementOf } from "../dom/ui/pageSurface";
import type { Child } from "../ui/piece";
import { doll } from "../ui/pieces";
import type { AfterBattleView, AfterBattleViewMaker, Befalling, Fought, Haul, LootTold } from "./afterBattleView";
import { scarred } from "./scarred";

/** How tall a painted figure stands in for a picture that can't be taken, in pixels. */
const STAND_IN_HEIGHT = 120;
const DOWN: ReadonlySet<Fate> = new Set(["dead", "wounded"]);

/** Everybody side by side as pictures, the fallen first: for a browser that draws no 3D. Nothing is acted out, so nothing is waited for. */
export const bandInPictures: AfterBattleViewMaker = (setting, fought, haul) => new BandInPictures(setting, fought, haul);

class BandInPictures implements AfterBattleView {
  readonly element: HTMLElement;
  readonly opened = Promise.resolve();
  private readonly setting: CampSetting;
  private readonly haul: Haul;
  private readonly places: ReadonlyMap<string, { readonly fought: Fought; readonly element: HTMLElement }>;

  constructor(setting: CampSetting, fought: readonly Fought[], haul: Haul) {
    this.setting = setting;
    this.haul = haul;
    const { finds, pay, client, sum } = haul;
    const sorted = [...fought.filter(({ fell }) => fell), ...fought.filter(({ fell }) => !fell)];
    this.places = new Map(sorted.map((each) => [each.id, { fought: each, element: el("div", { className: "fought-place" }, this.pictureOf(each, each, each.fell), each.tag) }]));
    const waits = client && el("div", { className: "fought-place client-place" }, this.pictureFor({ villagerId: client.villagerId }, false), client.tag);
    this.element = el("div", { className: "after-battle-view in-pictures", attrs: { "data-view": "pictures", "data-state": "ready" } }, finds.length + pay.length > 0 && sum, ...[...this.places.values()].map(({ element }) => element), waits);
    for (const { id, fate } of fought) if (fate) this.showFate(id, fate);
  }

  awaitFate(fighterId: string): Promise<void> {
    this.lookAtAll();
    this.places.get(fighterId)?.element.classList.add("looked-at");
    return Promise.resolve();
  }

  beat(): void {
    // A picture has no light that could go with it.
  }

  showFate(fighterId: string, fate: Fate): Befalling {
    const place = this.places.get(fighterId);
    place?.element.classList.add(`fate-${fate}`);
    if (place && !DOWN.has(fate)) place.element.firstElementChild?.replaceWith(this.pictureOf(place.fought, scarred(place.fought), false));
    return { worded: Promise.resolve(), over: Promise.resolve() };
  }

  lookAtAll(): void {
    for (const { element } of this.places.values()) element.classList.remove("looked-at");
  }

  bringLoot(told: LootTold): Promise<void> {
    const { finds, pay, client } = this.haul;
    if (client) told.answered();
    for (const find of finds) told.thrownDown(find);
    for (const { spoil, share } of [...pay, ...finds]) told.landed(spoil, share);
    return Promise.resolve();
  }

  raiseUp(fighterIds: readonly string[], rises: (fighterId: string) => void): Promise<void> {
    for (const id of fighterIds) rises(id);
    return Promise.resolve();
  }

  hurry(): void {
    // Nothing here takes any time.
  }

  finish(fates: ReadonlyMap<string, Fate>): void {
    for (const [id, fate] of fates) this.showFate(id, fate);
    this.lookAtAll();
  }

  dispose(): void {
    this.element.remove();
  }

  private pictureOf({ figure }: Fought, likeness: Likeness, down: boolean): HTMLElement {
    return this.pictureFor(likeness, down, doll(figure, STAND_IN_HEIGHT));
  }

  private pictureFor(likeness: Likeness, down: boolean, standIn?: Child): HTMLElement {
    return elementOf(pictureOfPerson(this.setting, likeness, down, { name: "fate-figure", standIn }));
  }
}
