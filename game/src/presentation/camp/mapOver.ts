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

  /** Spreads it out, or shows the one that is as it is now, with whatever the player was looking at there. */
  spread(model: MapScreenModel, emit: Emit, relicSlot: RelicSlot): void {
    const before = this.spreadOut;
    this.back = () => emit(model.back.intent);
    this.spreadOut = this.view.spread(model, emit, { lookedAt: before?.lookedAt() ?? null, relicSlot });
    if (before) {
      before.element.replaceWith(this.spreadOut.element);
    } else {
      this.spreadOut.element.classList.add("unrolling");
      this.screen.append(this.spreadOut.element);
      // Once the page shows it, so that the keyboard is at it.
      void Promise.resolve(this.spreadOut.element).then((element) => element.focus({ preventScroll: true }));
    }
    this.screen.classList.add("mapped");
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
