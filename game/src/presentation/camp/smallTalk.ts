import type { Villager } from "./road/campLook";

/** What the villagers have to say to the player: nothing that matters, one thing after another and then from the start. */
export class SmallTalk {
  private readonly said = new Map<string, number>();

  /** What a villager says now that the player has come up to them. */
  next({ id, sayings }: Pick<Villager, "id" | "sayings">): string | null {
    const times = this.said.get(id) ?? 0;
    this.said.set(id, times + 1);
    return sayings[times % sayings.length] ?? null;
  }
}
