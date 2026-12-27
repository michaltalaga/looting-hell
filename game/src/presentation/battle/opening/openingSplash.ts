import { el } from "../../dom/elements";
import type { SplashEnvironment } from "../splash/battleSplash";
import { BattleSplash, splashLine, splashTitle } from "../splash/battleSplash";
import type { OpeningStage } from "./openingTimeline";
import "./openingSplash.css";

/** The title over a battle that opens: hell's dark while the board loads, then the name of the place on a sheet over the whole field, until the camera has come down to the band. */
export class OpeningSplash {
  readonly element: HTMLElement;
  private readonly splash: BattleSplash;
  private readonly dark: HTMLElement;
  private readonly title: HTMLElement | null;
  private stage: OpeningStage = "waiting";

  /** `place`: what the battle is called, such as its mission; one with no name has no title. */
  constructor(place: string, env: SplashEnvironment, skip: () => void) {
    this.title = place === "" ? null : splashTitle("place", el("h2", { className: "box splash-sheet" }, place));
    this.splash = new BattleSplash(env, { testId: "battle-opening", titles: this.title ? [this.title] : [] }, skip);
    this.dark = el("div", { className: "splash-dark" }, splashLine(place));
    this.element = this.splash.element;
    this.element.prepend(this.dark);
    this.element.setAttribute("data-stage", this.stage);
  }

  /** Shows this stage of the opening. */
  show(stage: OpeningStage): void {
    if (stage === this.stage) return;
    this.stage = stage;
    this.element.setAttribute("data-stage", stage);
    this.dark.classList.toggle("gone", stage !== "waiting");
    // It stays up as the camera comes down; over, the splash fades out whole.
    if (stage === "field") this.splash.turnTo(this.title);
  }

  dispose(): void {
    this.splash.dispose();
  }
}
