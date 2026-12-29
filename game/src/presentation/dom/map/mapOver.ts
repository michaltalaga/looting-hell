import type { Emit } from "../../../application/view/intent";
import type { MapScreenModel } from "../../../application/view/mapScreenModel";
import type { HellMapView, RelicSlot } from "../../map/hellMapView";
import type { Piece } from "../../ui/piece";
import { drawing } from "../../ui/pieces";
import { el, focusOn } from "../elements";
import { OnPage } from "../ui/kinds/drawing";
import type { MapSpreader, SpreadMap } from "./spreadMap";

/**
 * The map of hell as it is looked at in the camp: spread out over its screen. It is laid out anew with each change of the game,
 * but the player never sees that: the one before them stays until all of the next is there, right under it, and has done what it does for that, and then fades off it.
 */
export class MapOver implements HellMapView {
  private readonly spreader: MapSpreader;
  /** Where maps lie. As in any dialog, keys are not the camera's of the camp behind it. */
  private place: HTMLElement | null = null;
  private laid: Piece | null = null;
  /** The map before the player. */
  private lying: SpreadMap | null = null;
  /** The one that is to take its place. */
  private next: SpreadMap | null = null;
  private back: () => void = () => undefined;

  constructor(spreader: MapSpreader) {
    this.spreader = spreader;
  }

  get isOpen(): boolean {
    return this.place !== null;
  }

  get piece(): Piece | null {
    return this.laid;
  }

  spread(model: MapScreenModel, emit: Emit, relicSlot: RelicSlot): void {
    this.back = () => emit(model.back.intent);
    this.next?.element.remove();
    // One that is only there until the next is ready leads nowhere any more: what it offered has been done.
    const map: SpreadMap = this.spreader.spread(model, (intent) => this.isLast(map) && emit(intent), { before: this.lying?.shown() ?? null, relicSlot });
    let gaveWay = Promise.resolve();
    if (this.lying && this.place) {
      this.next = map;
      map.element.classList.add("getting-ready");
      this.lying.element.before(map.element);
      gaveWay = this.lying.giveWay(map.shown(), this.place);
    } else {
      this.lying = map;
      map.element.classList.add("arriving");
      this.place = el("div", { className: "hell-map-place", attrs: { role: "dialog", "data-testid": "map-screen", "aria-label": model.heading, tabindex: "-1" } }, map.element);
      this.laid = drawing(new OnPage(this.place), "map");
      this.takeKeys(this.place);
    }
    void Promise.all([map.isWhole, gaveWay]).then(() => this.isLast(map) && this.show(map));
  }

  goBack(): void {
    if (this.isOpen) this.back();
  }

  close(): void {
    this.place = null;
    this.laid = null;
    this.lying = null;
    this.next = null;
  }

  private isLast(map: SpreadMap): boolean {
    return map === (this.next ?? this.lying);
  }

  /** Has it be the one before the player, now that all of it is there. */
  private show(map: SpreadMap): void {
    const before = this.lying === map ? null : this.lying;
    [this.lying, this.next] = [map, null];
    map.element.classList.remove("getting-ready");
    if (before) {
      // They may have gone on looking about on it meanwhile.
      map.lookAt(before.shown().lookedAt);
      this.fadeOff(before.element);
    }
    map.begin();
  }

  /** Takes a map away over the one that lies in its place, and gives that the keyboard, if the other had it. */
  private fadeOff(before: HTMLElement): void {
    const active = before.ownerDocument.activeElement;
    if (this.place?.contains(active)) {
      // What had it on the map may be gone: the way that was just opened has no button any more.
      this.place.focus({ preventScroll: true });
      if (this.lying) focusOn(this.lying.element, active?.getAttribute("data-focus") ?? "");
    }
    before.inert = true;
    before.classList.add("fading-off");
    void Promise.allSettled(before.getAnimations().map(({ finished }) => finished)).then(() => before.remove());
  }

  /** Has the keyboard at the map once the page shows it. */
  private takeKeys(place: HTMLElement): void {
    void Promise.resolve().then(() => {
      if (!place.contains(place.ownerDocument.activeElement)) place.focus({ preventScroll: true });
    });
  }
}
