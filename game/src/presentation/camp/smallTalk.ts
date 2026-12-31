import type { Villager } from "./road/campLook";

/** What the villagers have to say to the player: nothing that matters, one thing after another and then from the start. What goes on in the camp comes first, as soon as there is something. */
export class SmallTalk {
  private readonly said = new Map<string, number>();
  /** The first thing each of them had to say the last time. */
  private readonly began = new Map<string, string | undefined>();

  /** What a villager says now that the player has come up to them. `news`: what they have to say of what goes on in the camp. */
  next({ id, sayings: usual }: Pick<Villager, "id" | "sayings">, news: readonly string[] = []): string | null {
    const sayings = [...news, ...usual];
    const times = this.began.get(id) === sayings[0] ? (this.said.get(id) ?? 0) : 0;
    this.began.set(id, sayings[0]);
    this.said.set(id, times + 1);
    return sayings[times % sayings.length] ?? null;
  }
}
