import type { MapScreenModel } from "../../application/view/mapScreenModel";
import type { Emit } from "../dom/elements";
import { el, focusOn } from "../dom/elements";
import type { HellMapView, RelicSlot, SpreadMap } from "../dom/map/hellMapView";

/**
 * The map of hell as it is looked at in the camp: spread out over its screen. It is laid out anew with each change of the game,
 * but the player never sees that: the one before them stays until all of the next is there, right under it, and then fades off it.
 */
export class MapOver {
  private readonly screen: HTMLElement;
  private readonly view: HellMapView;
  /** Where maps lie. As in any dialog, keys are not the camera's of the camp behind it. */
  private place: HTMLElement | null = null;
  /** The map before the player. */
  private lying: SpreadMap | null = null;
  /** The one that is to take its place. */
  private next: SpreadMap | null = null;
  private back: () => void = () => undefined;

  constructor(screen: HTMLElement, view: HellMapView) {
    this.screen = screen;
    this.view = view;
  }

  get isOpen(): boolean {
    return this.place !== null;
  }

  /** Spreads it out, or shows the one that is as it is now, with whatever the player was looking at there: where a level more is open since, it unrolls that far. */
  spread(model: MapScreenModel, emit: Emit, relicSlot: RelicSlot): void {
    this.back = () => emit(model.back.intent);
    this.next?.element.remove();
    // One that is only there until the next is ready leads nowhere any more: what it offered has been done.
    const map: SpreadMap = this.view.spread(model, (intent) => this.isLast(map) && emit(intent), { before: this.lying?.shown() ?? null, relicSlot });
    if (this.lying) {
      this.next = map;
      map.element.classList.add("getting-ready");
      this.lying.element.before(map.element);
    } else {
      this.lying = map;
      map.element.classList.add("arriving");
      this.place = el("div", { className: "hell-map-place", attrs: { role: "dialog", "data-testid": "map-screen", "aria-label": model.heading, tabindex: "-1" } }, map.element);
      this.screen.append(this.place);
      this.takeKeys(this.place);
    }
    this.screen.classList.add("mapped");
    void map.isWhole.then(() => this.isLast(map) && this.show(map));
  }

  /** Leaves it for the camp, as its own button does. */
  goBack(): void {
    if (this.isOpen) this.back();
  }

  close(): void {
    this.place?.remove();
    this.place = this.lying = this.next = null;
    this.screen.classList.remove("mapped");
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
