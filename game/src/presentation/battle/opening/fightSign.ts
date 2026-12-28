import type { PieceOf } from "../../ui/piece";
import { box } from "../../ui/pieces";
import { PassingSign } from "../passingSign";
import type { Lettering } from "../splash/lettering";
import { lettering } from "../splash/lettering";
import battleBegins from "../splash/parchments/battle-begins.webp";
import type { OpeningListener } from "./openingTimeline";
import "./fightSign.css";

const BATTLE_BEGINS: Lettering = { parchment: battleBegins, words: "Battle begins", width: 1200, height: 533, middle: 0.37, letters: 0.14 };
/** How long the sign is up, in milliseconds, from its slam until it is gone (`fightSign.css`). */
const UP_FOR_MS = 1900;

/** The sign that slams down over the field each time the two sides meet. */
export class FightSign extends PassingSign {
  private readonly announce: OpeningListener;

  constructor(changed: () => void, announce: OpeningListener = () => {}) {
    super(UP_FOR_MS, changed);
    this.announce = announce;
  }

  get piece(): PieceOf<"part"> {
    return box({ name: `fight-sign ${this.state}`, key: this.key, marks: { testid: "fight-sign" }, unread: true }, lettering(BATTLE_BEGINS));
  }

  override show(): void {
    super.show();
    this.announce({ type: "fightBegins" });
  }
}
