import type { MapScreenModel } from "../../application/view/mapScreenModel";
import type { Emit } from "../dom/elements";
import type { HellMapView, RelicSlot, SpreadMap } from "../dom/map/hellMapView";

/** The map of hell as it is looked at in the camp: spread out over its screen. */
export class MapOver {
  private readonly screen: HTMLElement;
  private readonly view: HellMapView;
  private spreadOut: SpreadMap | null = null;
  private back: () => void = () => undefined;

  constructor(screen: HTMLElement, view: HellMapView) {
    this.screen = screen;
    this.view = view;
  }

  get isOpen(): boolean {
    return this.spreadOut !== null;
  }

  /** Spreads it out, or shows the one that is as it is now, with whatever the player was looking at there: where a level more is open since, it unrolls that far. */
  spread(model: MapScreenModel, emit: Emit, relicSlot: RelicSlot): void {
    const before = this.spreadOut;
    this.back = () => emit(model.back.intent);
    this.spreadOut = this.view.spread(model, emit, { before: before?.shown() ?? null, relicSlot });
    if (before) {
      const hadKeys = before.element.contains(before.element.ownerDocument.activeElement);
      before.element.replaceWith(this.spreadOut.element);
      if (hadKeys) this.takeKeys(this.spreadOut.element);
    } else {
      this.spreadOut.element.classList.add("arriving");
      this.screen.append(this.spreadOut.element);
      this.takeKeys(this.spreadOut.element);
    }
    this.screen.classList.add("mapped");
  }

  /** Has the keyboard at the map once the page shows it, unless what had it on the map is there still: the way that was just opened has no button any more. */
  private takeKeys(map: HTMLElement): void {
    void Promise.resolve().then(() => {
      if (!map.contains(map.ownerDocument.activeElement)) map.focus({ preventScroll: true });
    });
  }

  /** Leaves it for the camp, as its own button does. */
  goBack(): void {
    if (this.spreadOut) this.back();
  }

  close(): void {
    this.spreadOut?.element.remove();
    this.spreadOut = null;
    this.screen.classList.remove("mapped");
  }
}
