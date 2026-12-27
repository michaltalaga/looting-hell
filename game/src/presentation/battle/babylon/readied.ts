/** Things that take a while to make ready, such as models: each is made once, as it is first asked for. */
export class Readied<Thing> {
  private readonly things = new Map<string, Promise<void> | { readonly made: Thing | null }>();

  /** A thing by its name, `make` starting on it the first time: "waiting" until it is there, and null for one that couldn't be made. */
  ask(name: string, make: () => Promise<Thing>): Thing | "waiting" | null {
    const found = this.things.get(name);
    if (found) return found instanceof Promise ? "waiting" : found.made;
    const note = (made: Thing | null) => void this.things.set(name, { made });
    this.things.set(name, make().then(note, () => note(null)));
    return "waiting";
  }

  /** All that have been made. */
  get made(): readonly Thing[] {
    return [...this.things.values()].flatMap((state) => (state instanceof Promise || state.made === null ? [] : [state.made]));
  }

  /** The names of those being made. */
  get coming(): readonly string[] {
    return [...this.things].flatMap(([name, state]) => (state instanceof Promise ? [name] : []));
  }

  /** Whether a thing isn't ready, asked for or not. One that couldn't be made never will be, and isn't waited for. */
  lacks(name: string): boolean {
    const found = this.things.get(name);
    return !found || found instanceof Promise;
  }

  /** Resolves once all that were being made are there, or have failed. */
  async settled(): Promise<void> {
    await Promise.all([...this.things.values()].filter((state) => state instanceof Promise));
  }
}
