import type { PieceOf } from "../ui/piece";
import { box, button, status } from "../ui/pieces";
import type { Villager } from "./road/campLook";
import "./smallTalk.css";

/** What the villagers say to the player, on their cards: nothing that matters, one thing after another and then from the start. */
export class SmallTalk {
  private readonly said = new Map<string, number>();
  /** Has the card shown again. */
  private readonly changed: () => void;

  constructor(changed: () => void) {
    this.changed = changed;
  }

  /** The player comes up to a villager, who has something new to say each time. */
  comeUpTo(villagerId: string): void {
    this.said.set(villagerId, (this.said.get(villagerId) ?? -1) + 1);
  }

  /** What the villager says now, and a way to have them go on. */
  pieces({ id, sayings }: Pick<Villager, "id" | "sayings">): readonly PieceOf<"part">[] {
    const goOn = () => {
      this.comeUpTo(id);
      this.changed();
    };
    return [status({ name: "saying" }, sayings[(this.said.get(id) ?? 0) % sayings.length]), box({ name: "card-foot" }, button("other", { key: "go on", press: goOn }, "Talk on"))];
  }
}
