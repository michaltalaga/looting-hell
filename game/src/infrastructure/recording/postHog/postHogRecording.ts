import type { PostHog } from "posthog-js/no-external";
import type { PlayFacts, PlayRecording, PlayStep } from "../../../domain/ports/playRecorder";
import { postHogSettings, PROJECT_KEY } from "./postHogSettings";

/** What the recording needs of PostHog's own code. */
export type PostHogClient = Pick<PostHog, "capture" | "has_opted_out_capturing" | "opt_in_capturing" | "opt_out_capturing"> & { init(...given: Parameters<PostHog["init"]>): unknown };

/** Records how the game is played at PostHog: the steps it is told, the clicks, the pages and errors it sees by itself, and the screen as it moves. */
export class PostHogRecording implements PlayRecording {
  private readonly client: PostHogClient;
  private readonly dotsAcross: () => number;
  private facts: PlayFacts = {};
  private isBegun = false;

  /** `dotsAcross`: how many dots of the screen the game's window is wide now. */
  constructor(client: PostHogClient, dotsAcross: () => number) {
    this.client = client;
    this.dotsAcross = dotsAcross;
  }

  start(): void {
    if (!this.isBegun) this.client.init(PROJECT_KEY, postHogSettings(() => this.facts, this.dotsAcross()));
    this.isBegun = true;
    // It remembers being stopped, on another page or an earlier visit too.
    if (this.client.has_opted_out_capturing()) this.client.opt_in_capturing({ captureEventName: false });
  }

  stop(): void {
    if (this.isBegun) this.client.opt_out_capturing();
  }

  about(facts: PlayFacts): void {
    this.facts = { ...this.facts, ...facts };
  }

  note({ name, facts = {} }: PlayStep): void {
    this.client.capture(name, { ...facts });
  }
}
