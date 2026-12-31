import type { Clock } from "./clock";
import type { Goer } from "./goer";
import { isYetToCome } from "./goer";

/** Everybody in a camp, as they are at this moment: what all that has to do with going about it looks at. */
export class Everybody {
  private readonly clock: Clock;
  private goers: ReadonlyMap<string, Goer> = new Map();
  /** Those who wait to be sent somewhere, whoever was asked first before the others. */
  private readonly asked = new Set<string>();

  constructor(clock: Clock) {
    this.clock = clock;
  }

  /** By their ids; another map as soon as anything about any of them is another. */
  get byId(): ReadonlyMap<string, Goer> {
    return this.goers;
  }

  get all(): readonly Goer[] {
    return [...this.goers.values()];
  }

  /** Those who can be seen. */
  get about(): readonly Goer[] {
    return this.all.filter((goer) => !isYetToCome(goer, this.clock.now));
  }

  /** Those who are still to be sent somewhere, in the order in which they were asked to go. */
  get waiting(): readonly Goer[] {
    return [...this.asked].flatMap((id) => this.get(id) ?? []).filter(({ lent }) => !lent);
  }

  get(id: string): Goer | undefined {
    return this.goers.get(id);
  }

  /** From now on there are these, and nobody else. */
  become(goers: readonly Goer[]): void {
    this.goers = new Map(goers.map((goer) => [goer.bound.id, goer]));
    for (const id of this.asked) if (!this.goers.has(id)) this.asked.delete(id);
    this.note(goers);
  }

  /** From now on these are as is said here, and the others as they were. */
  put(...goers: readonly Goer[]): void {
    this.goers = new Map([...this.goers, ...goers.map((goer): [string, Goer] => [goer.bound.id, goer])]);
    this.note(goers);
  }

  /** The same, as if they were asked to go only now, in this order. */
  askAnew(...goers: readonly Goer[]): void {
    for (const { bound: { id } } of goers) this.asked.delete(id);
    this.put(...goers);
  }

  private note(goers: readonly Goer[]): void {
    for (const { bound: { id }, waits } of goers) {
      if (waits) this.asked.add(id);
      else this.asked.delete(id);
    }
  }
}
