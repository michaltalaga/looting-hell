import type { Pace } from "../../domain/battle/pace";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { SettingStore } from "../../domain/ports/settingStore";

const SETTING = "battle-pace";

/** How fast fighters move in battle, as the player chose: kept in the browser's settings, the same on every page, and told to whoever listens as it changes. */
export class PaceOption {
  readonly paces: readonly Pace[];
  private readonly settings: SettingStore;
  private readonly listeners = new Set<(pace: Pace) => void>();
  private current: Pace;

  /** The first pace is the one until the player chooses another. */
  constructor(settings: SettingStore, paces: readonly Pace[]) {
    const [first] = paces;
    if (!first) throw new Error("There are no paces to choose from");
    this.settings = settings;
    this.paces = paces;
    this.current = this.offered(settings.read(SETTING)) ?? first;
  }

  get chosen(): Pace {
    return this.current;
  }

  choose(id: string): void {
    const pace = this.offered(id);
    if (!pace || pace === this.current) return;
    this.current = pace;
    this.settings.write(SETTING, id);
    for (const listener of [...this.listeners]) listener(pace);
  }

  listen(listener: (pace: Pace) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private offered(id: string | null): Pace | undefined {
    return this.paces.find((pace) => pace.id === id);
  }
}
