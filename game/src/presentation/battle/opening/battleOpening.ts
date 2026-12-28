import type { BoardPicture } from "../../../application/view/battle/boardPicture";
import type { BoardStage } from "../boardStage";
import { takeAnyKey } from "../../dom/anyKey";
import type { SplashEnvironment } from "../splash/battleSplash";
import type { OpeningFlight } from "./openingFlight";
import { cutOver, flightOver, LANDED } from "./openingFlight";
import { OpeningSplash } from "./openingSplash";
import type { OpeningListener, OpeningStage } from "./openingTimeline";
import { OpeningTimeline } from "./openingTimeline";

/** How long the splash takes to fade once it is over, in seconds (`battleSplash.css`); then it is taken off the page. */
const FADE_SECONDS = 0.6;

/** How a battle opens, and the fights in it: what it is called, what the splash needs, and who goes along with it, such as its sounds. */
export interface OpeningScript extends SplashEnvironment {
  readonly place: string;
  readonly announce?: OpeningListener;
}

/**
 * A battle's opening: a splash over the board and a camera flight under it, from the whole field seen from its side to the
 * view the battle starts with. Until it is over it keeps every click and key from the battle, and any of them skips it.
 */
export class BattleOpening {
  private readonly script: OpeningScript;
  private readonly timeline: OpeningTimeline;
  private readonly splash: OpeningSplash;
  private readonly letKeysGo: () => void;
  private flight: OpeningFlight | null = null;
  private landed = false;
  private fading = 0;

  constructor(screen: HTMLElement, script: OpeningScript) {
    this.script = script;
    this.timeline = new OpeningTimeline(script.announce);
    this.splash = new OpeningSplash(script.place, script, () => this.timeline.skip());
    screen.append(this.splash.element);
    this.letKeysGo = takeAnyKey(screen.ownerDocument, () => this.timeline.skip());
  }

  get stage(): OpeningStage {
    return this.timeline.stage;
  }

  /** Whether nothing of it is left, not even its splash fading out. */
  get isGone(): boolean {
    return this.landed && this.fading >= FADE_SECONDS;
  }

  /** One frame: the camera flies on, before the board is drawn. */
  frame(seconds: number, stage: BoardStage, board: BoardPicture, aspect: number): void {
    if (this.landed) {
      this.fading += seconds;
      return;
    }
    // The board opens on the view the battle starts with: where the flight lands.
    if (!this.flight && stage.sight) this.flight = (this.script.still ? cutOver : flightOver)(board, stage.sight, aspect);
    this.timeline.frame(seconds, stage.isReady);
    const over = this.stage === "over";
    if (this.flight) stage.lookFrom(this.flight(over ? LANDED : this.timeline.seconds));
    this.splash.show(this.stage);
    if (!over) return;
    this.landed = true;
    this.letKeysGo();
  }

  dispose(): void {
    this.letKeysGo();
    this.splash.dispose();
  }
}
