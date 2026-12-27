import { el } from "../../dom/elements";
import type { Lettering, SplashEnvironment } from "../splash/battleSplash";
import { lettering, BattleSplash, splashTitle } from "../splash/battleSplash";
import defeat from "../splash/parchments/defeat.webp";
import victory from "../splash/parchments/victory.webp";
import type { EndingStage } from "./endingTimeline";
import "./endingSplash.css";

const VICTORY: Lettering = { parchment: victory, words: "Victory", width: 1200, height: 533, middle: 0.37, letters: 0.185 };
const DEFEAT: Lettering = { parchment: defeat, words: "Defeat", width: 1200, height: 593, middle: 0.37, letters: 0.215 };

/** The title over a battle that is over: nothing while the last fighter falls and lies there, then "Victory", or "Defeat" in a deeper dark, and hell's dark as the player leaves. */
export class EndingSplash {
  readonly element: HTMLElement;
  private readonly splash: BattleSplash;
  private readonly title: HTMLElement;
  private readonly dark: HTMLElement;
  private stage: EndingStage = "fall";

  constructor(won: boolean, env: SplashEnvironment, clicked: () => void) {
    this.title = splashTitle(won ? "victory" : "defeat", lettering(won ? VICTORY : DEFEAT));
    this.splash = new BattleSplash(env, { testId: "battle-ending", titles: [this.title] }, clicked);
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
