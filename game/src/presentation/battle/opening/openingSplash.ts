import { el } from "../../dom/elements";
import type { Lettering, SplashEnvironment } from "../splash/battleSplash";
import { lettering, BattleSplash, splashLine, splashTitle } from "../splash/battleSplash";
import type { OpeningStage } from "./openingTimeline";
import "./openingSplash.css";

const BATTLE_BEGINS: Lettering = { file: "battle-begins.webp", words: "Battle begins", width: 1200, height: 533, middle: 0.37, letters: 0.14 };
const DEPLOYMENT: Lettering = { file: "deployment.webp", words: "Deployment", width: 1200, height: 548, middle: 0.37, letters: 0.155 };

/** The titles over a battle that opens: hell's dark while the board loads, "Battle begins" over the whole field, then "Deployment" as the camera comes down. */
export class OpeningSplash {
  readonly element: HTMLElement;
  private readonly splash: BattleSplash;
  private readonly dark: HTMLElement;
  private readonly titles: Readonly<Record<OpeningStage, HTMLElement | null>>;
  private stage: OpeningStage = "waiting";

  /** `place`: what the battle is called, such as its mission. */
  constructor(place: string, env: SplashEnvironment, skip: () => void) {
    const battle = splashTitle("battle", splashLine(place), lettering(BATTLE_BEGINS));
    const deployment = splashTitle("deployment", lettering(DEPLOYMENT), splashLine("Set your band down"));
    this.titles = { waiting: null, battle, deployment, over: null };
    this.splash = new BattleSplash(env, { testId: "battle-opening", titles: [battle, deployment] }, skip);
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
    // Over, the splash fades out whole, with the title it had last.
    if (stage !== "over") this.splash.turnTo(this.titles[stage]);
  }

  dispose(): void {
    this.splash.dispose();
  }
}
