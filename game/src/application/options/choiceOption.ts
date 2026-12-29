import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { SettingStore } from "../../domain/ports/settingStore";
import type { Choice, OneOf } from "../view/offeredOptions";

/** A choice that is kept from one visit to the next. */
export interface KeptChoice extends Choice {
  /** The ids of choices it has taken the place of: whoever had chosen one of those has this now. */
  readonly insteadOf?: readonly string[];
}

/** The choice to start with: the one asked for, else the one made last, else the usual one, else the first. */
export function startingChoice<Each extends KeptChoice>(offered: readonly Each[], asked: string | null, remembered: string | null, usual: string | null = null): Each {
  const [first] = offered;
  if (!first) throw new Error("There is nothing to choose from");
  const called = (wanted: string | null) => offered.find(({ id, insteadOf = [] }) => id === wanted || (wanted !== null && insteadOf.includes(wanted)));
  return called(asked) ?? called(remembered) ?? called(usual) ?? first;
}

/** An option that is one of a few, such as how fast fighters move: kept in the browser's settings, the same on every page, and told to whoever listens as it changes. */
export class ChoiceOption<Each extends KeptChoice> implements OneOf<Each> {
  readonly offered: readonly Each[];
  private readonly settings: SettingStore;
  private readonly setting: string;
  private readonly listeners = new Set<(chosen: Each) => void>();
  private current: Each;

  /** The first on offer is the one until the player chooses another, or the `usual` one where that isn't the first. `asked`: the one to start with whatever was chosen last, such as one the address names. */
  constructor(settings: SettingStore, setting: string, offered: readonly Each[], asked: string | null = null, usual: string | null = null) {
    this.settings = settings;
    this.setting = setting;
    this.offered = offered;
    this.current = startingChoice(offered, asked, settings.read(setting), usual);
  }

  get chosen(): Each {
    return this.current;
  }

  choose(id: string): void {
    const chosen = this.offered.find((each) => each.id === id);
    if (!chosen) return;
    this.settings.write(this.setting, id);
    if (chosen === this.current) return;
    this.current = chosen;
    for (const listener of [...this.listeners]) listener(chosen);
  }

  listen(listener: (chosen: Each) => void): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
