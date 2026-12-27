import { el } from "../../dom/elements";
import { replay } from "../../title/styles/kit";
import type { Lettering } from "../splash/battleSplash";
import { lettering } from "../splash/battleSplash";
import battleBegins from "../splash/parchments/battle-begins.webp";
import type { OpeningListener } from "./openingTimeline";
import "./fightSign.css";

const BATTLE_BEGINS: Lettering = { parchment: battleBegins, words: "Battle begins", width: 1200, height: 533, middle: 0.37, letters: 0.14 };
/** How long the sign is up, in milliseconds, from its slam until it is gone (`fightSign.css`). */
const UP_FOR_MS = 1900;

/** The sign that slams down over the field each time the two sides meet, and is gone again by itself: the player looks at the field and may click there meanwhile. */
export class FightSign {
  readonly element = el("div", { className: "fight-sign", attrs: { "data-testid": "fight-sign", "aria-hidden": "true" } }, lettering(BATTLE_BEGINS));
  private readonly announce: OpeningListener;
  private falling: ReturnType<typeof setTimeout> | null = null;

  constructor(announce: OpeningListener = () => {}) {
    this.announce = announce;
  }

  show(): void {
    this.forget();
    replay(this.element, "up");
    this.falling = setTimeout(() => this.takeDown(), UP_FOR_MS);
    this.announce({ type: "fightBegins" });
  }

  /** Nothing of it is left on the screen. */
  takeDown(): void {
    this.forget();
    this.element.classList.remove("up");
  }

  dispose(): void {
    this.takeDown();
    this.element.remove();
  }

  private forget(): void {
    if (this.falling !== null) clearTimeout(this.falling);
    this.falling = null;
  }
}
