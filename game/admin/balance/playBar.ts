import { button, h } from "../editor/view/dom.ts";

/** Says what is under way and how far it has come, from 0 to 1. */
export type Tell = (said: string, share: number) => void;

export interface PlayBarSetup {
  /** What is counted as it goes on, such as the campaigns played. */
  readonly counts: string;
  readonly start: () => void;
  /** Has whoever plays drop everything. What was under way then never comes, or comes to nothing. */
  readonly stop: () => void;
  /** Told as something begins or ends. */
  readonly onChange: () => void;
}

/** What a page of the simulator has played by: the button that starts it, the one that stops it, and how far it has come. */
export class PlayBar {
  readonly buttons: readonly HTMLElement[];
  readonly told: readonly HTMLElement[];
  private readonly setup: PlayBarSetup;
  private readonly run: HTMLButtonElement;
  private readonly halt = button("Stop", () => this.stop());
  private readonly status = h("p", { className: "run-status", attrs: { role: "status" } });
  private readonly progress: HTMLProgressElement;
  /** Counts the runs, so that one stopped meanwhile is told from the one under way; null while nothing plays. */
  private running: number | null = null;
  private runs = 0;

  constructor(setup: PlayBarSetup) {
    this.setup = setup;
    this.run = button("", setup.start, { className: "primary" });
    this.progress = h("progress", { attrs: { max: "1", "aria-label": setup.counts } });
    this.buttons = [this.run, this.halt];
    this.told = [this.progress, this.status];
  }

  get isPlaying(): boolean {
    return this.running !== null;
  }

  /** Does this, and hands on what came of it to be told in a line, unless it was stopped meanwhile. */
  async play<T>(said: string, work: (tell: Tell) => Promise<T>, onDone: (found: T) => string): Promise<void> {
    const running = (this.runs += 1);
    this.running = running;
    const isOn = () => this.running === running;
    this.tell(said, 0);
    this.setup.onChange();
    try {
      const found = await work((now, share) => isOn() && this.tell(now, share));
      if (isOn()) this.finish(onDone(found));
    } catch (error) {
      if (isOn()) this.finish(`It broke down: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /** Forgets what was told last. */
  clear(): void {
    this.tell("", 0);
  }

  /** Shows what can be pressed now: to start, under this name, where there is anything to start, or else to stop. */
  draw(start: string, canStart = true): void {
    this.run.textContent = start;
    this.run.disabled = !canStart;
    this.run.hidden = this.isPlaying;
    this.halt.hidden = !this.isPlaying;
    this.progress.hidden = !this.isPlaying;
  }

  private stop(): void {
    this.setup.stop();
    this.finish("Stopped");
  }

  private finish(said: string): void {
    this.running = null;
    this.tell(said, 1);
    this.setup.onChange();
  }

  private tell(said: string, share: number): void {
    this.status.textContent = said;
    this.progress.value = share;
  }
}
