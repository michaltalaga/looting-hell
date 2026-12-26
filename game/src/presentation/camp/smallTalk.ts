import { el } from "../dom/elements";
import type { Villager } from "./road/campLook";
import "./smallTalk.css";

/**
 * What the villagers say to the player, on their cards: nothing that matters, one thing after another and then from the
 * start. A card is drawn anew after every change in the camp, so this remembers what each of them said last.
 */
export class SmallTalk {
  private readonly said = new Map<string, number>();

  /** The player comes up to a villager, who has something new to say each time. */
  comeUpTo(villagerId: string): void {
    this.said.set(villagerId, (this.said.get(villagerId) ?? -1) + 1);
  }

  /** What the villager says now, and a way to have them go on. */
  render({ id, sayings }: Pick<Villager, "id" | "sayings">): readonly HTMLElement[] {
    const words = el("p", { className: "saying", attrs: { role: "status" } });
    const say = () => {
      words.textContent = sayings[(this.said.get(id) ?? 0) % sayings.length] ?? "";
    };
    say();
    const goOn = el("button", {
      className: "button button-small",
      attrs: { type: "button", "data-focus": "go on" },
      onClick: () => {
        this.comeUpTo(id);
        say();
      },
    }, "Talk on");
    return [words, el("div", { className: "card-foot" }, goOn)];
  }
}
