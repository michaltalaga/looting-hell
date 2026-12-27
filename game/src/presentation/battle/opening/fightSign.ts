import { el } from "../../dom/elements";
import { PassingSign } from "../passingSign";
import type { Lettering } from "../splash/battleSplash";
import { lettering } from "../splash/battleSplash";
import battleBegins from "../splash/parchments/battle-begins.webp";
import type { OpeningListener } from "./openingTimeline";
import "./fightSign.css";

const BATTLE_BEGINS: Lettering = { parchment: battleBegins, words: "Battle begins", width: 1200, height: 533, middle: 0.37, letters: 0.14 };
/** How long the sign is up, in milliseconds, from its slam until it is gone (`fightSign.css`). */
const UP_FOR_MS = 1900;

/** The sign that slams down over the field each time the two sides meet. */
export class FightSign extends PassingSign {
  private readonly announce: OpeningListener;

  constructor(announce: OpeningListener = () => {}) {
    super(el("div", { className: "fight-sign", attrs: { "data-testid": "fight-sign", "aria-hidden": "true" } }, lettering(BATTLE_BEGINS)), UP_FOR_MS);
    this.announce = announce;
  }

  override show(): void {
    super.show();
    this.announce({ type: "fightBegins" });
  }
}
