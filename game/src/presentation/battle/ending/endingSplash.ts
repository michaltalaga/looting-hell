import { el } from "../../dom/elements";
import type { Lettering, SplashEnvironment } from "../splash/moltenSplash";
import { lettering, MoltenSplash, splashTitle } from "../splash/moltenSplash";
import type { EndingStage } from "./endingTimeline";
import "./endingSplash.css";

const VICTORY: Lettering = { file: "victory.webp", words: "Victory", width: 1200, height: 647 };
const DEFEAT: Lettering = { file: "defeat.webp", words: "Defeat", width: 1200, height: 704 };
/** A victory rains gold: this share of the embers are coins. */
const VICTORY_COINS = 0.35;

/** The title over a battle that is over: nothing while the last fighter falls, then "Victory" among falling gold or "Defeat" in the dark, and hell's dark as the player leaves. */
export class EndingSplash {
  readonly element: HTMLElement;
  private readonly splash: MoltenSplash;
  private readonly title: HTMLElement;
  private readonly dark: HTMLElement;
  private stage: EndingStage = "fall";

  constructor(won: boolean, env: SplashEnvironment, clicked: () => void) {
    this.title = splashTitle(won ? "victory" : "defeat", lettering(won ? VICTORY : DEFEAT));
    this.splash = new MoltenSplash(env, { testId: "battle-ending", titles: [this.title], coinShare: won ? VICTORY_COINS : 0 }, clicked);
    this.dark = el("div", { className: "splash-dark gone" });
    this.element = this.splash.element;
    this.element.classList.add(won ? "won" : "lost");
    this.element.append(this.dark);
    this.element.setAttribute("data-stage", this.stage);
  }

  /** Shows this stage of the ending. */
  show(stage: EndingStage): void {
    if (stage === this.stage) return;
    // Whether the title passed by itself or was hurried on, it is there from here on.
    if (stage === "title") this.splash.turnTo(this.title);
    this.stage = stage;
    this.element.setAttribute("data-stage", stage);
    this.dark.classList.toggle("gone", stage !== "leaving");
  }

  dispose(): void {
    this.splash.dispose();
  }
}
