import type { Emit } from "../../application/view/intent";
import type { MapScreenModel } from "../../application/view/mapScreenModel";
import type { HellMapView, RelicSlot, SpreadMap } from "../map/hellMapView";
import type { Piece } from "../ui/piece";

/** The map of hell as it is looked at in the camp: spread out over its screen. */
export class MapOver {
  private readonly view: HellMapView;
  private spreadOut: SpreadMap | null = null;
  private back: () => void = () => undefined;

  constructor(view: HellMapView) {
    this.view = view;
  }

  get isOpen(): boolean {
    return this.spreadOut !== null;
  }

  /** The map, for the camp's screen to lay over all else; null while it is put away. */
  get piece(): Piece | null {
    return this.spreadOut?.piece ?? null;
  }

  /** Spreads it out, or shows the one that is as it is now, with whatever the player was looking at there: where a level more is open since, it unrolls that far. */
  spread(model: MapScreenModel, emit: Emit, relicSlot: RelicSlot): void {
    const before = this.spreadOut;
    const takesKeys = before?.hasKeys ?? true;
    this.back = () => emit(model.back.intent);
    this.spreadOut = this.view.spread(model, emit, { before: before?.shown() ?? null, relicSlot });
    if (takesKeys) this.takeKeys(this.spreadOut);
  }

  /** Has the keyboard at the map once the screen shows it, unless what had it on the map is there still: the way that was just opened has no button any more. */
  private takeKeys(map: SpreadMap): void {
    void Promise.resolve().then(() => {
      if (!map.hasKeys) map.takeKeys();
    });
  }

  /** Leaves it for the camp, as its own button does. */
  goBack(): void {
    if (this.spreadOut) this.back();
  }

  close(): void {
    this.spreadOut = null;
  }
}
