import type { Villager } from "../../camp/road/campLook";
import { TagOver } from "../../ui/parts/tagOver";
import { tipSheet } from "../../ui/parts/tipSheet";
import type { PieceOf } from "../../ui/piece";
import { group, item, line, list, pressable, strong } from "../../ui/pieces";
import type { DeathList } from "./deathList";
import "./measuring.css";

/** What his tag needs of whoever has him there. */
export interface UndertakerAsked {
  /** What a fighter is called; null for one who has left the band. */
  readonly nameOf: (id: string) => string | null;
  /** Has him say something, as he is spoken to; `over`: called once he has. */
  readonly speak: (over: () => void) => void;
}

/** What is told of The Undertaker to whoever points at him as he measures the living: who he is, and his page as it is by now. It gives way to his words while he says something. */
export class UndertakerTag {
  readonly over: TagOver;
  private readonly who: Pick<Villager, "id" | "name" | "trade">;
  private readonly list: DeathList;
  private readonly asked: UndertakerAsked;
  private isSpeaking = false;
  private isLeftward = false;
  /** What of his page was told last. */
  private told = "";

  constructor(who: Pick<Villager, "id" | "name" | "trade">, list: DeathList, asked: UndertakerAsked) {
    this.who = who;
    this.list = list;
    this.asked = asked;
    this.over = new TagOver("the undertaker", () => ({ tag: this.button, thing: "villager" }));
  }

  /** Tells what has changed of him, who stands there now. */
  tell(x: number): void {
    const now = JSON.stringify([this.list.entries, x > 0]);
    if (now === this.told) return;
    this.told = now;
    this.isLeftward = x > 0;
    this.over.changed();
  }

  private speaks(does: boolean): void {
    if (this.isSpeaking === does) return;
    this.isSpeaking = does;
    this.over.changed();
  }

  private readonly press = (): void => {
    this.speaks(true);
    this.asked.speak(() => this.speaks(false));
  };

  private get button(): PieceOf<"button"> {
    const { id, name, trade } = this.who;
    return pressable(
      { name: `muster-undertaker villager${this.isLeftward ? " leftward" : ""}`, key: `villager:${id}`, label: `${name}, ${trade}`, marks: { villager: id }, press: this.press },
      !this.isSpeaking && tipSheet(
        { name: "muster-tip" },
        strong({ name: "heading" }, name),
        line({ name: "small", key: "trade" }, trade),
        this.page,
      ),
    );
  }

  private get page(): PieceOf<"part"> | null {
    const entries = this.list.entries.flatMap(({ id, isCrossedOut }) => {
      const name = this.asked.nameOf(id);
      return name === null ? [] : [{ name, isCrossedOut }];
    });
    if (entries.length === 0) return null;
    return group({ name: "undertaker-page", key: "page", label: "His page" }, list({}, ...entries.map(({ name, isCrossedOut }, index) => item({ name: isCrossedOut ? "crossed-out" : "", key: `${index}`, label: isCrossedOut ? `${name}, crossed out` : name }, name))));
  }
}
