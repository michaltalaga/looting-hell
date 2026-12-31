import type { PlayFacts, PlayRecorder, PlayRecording, PlayStep } from "../../domain/ports/playRecorder";
import { RECORDED } from "../view/recordingChoice";
import type { Choice, OneOf } from "../view/offeredOptions";

/** Whether the player has agreed to be recorded, which they may change at any time. */
export type Agreement = Pick<OneOf<Choice>, "chosen" | "listen">;

/**
 * Records how somebody plays only while they agree to it. Before that nothing is kept or sent, and what records isn't even
 * fetched. Where it can't be had, as where a browser blocks it, the game goes on without.
 */
export class AgreedRecorder implements PlayRecorder {
  private readonly agreement: Agreement;
  private readonly fetchRecording: () => Promise<PlayRecording>;
  private facts: PlayFacts = {};
  /** What happened while the recording was being fetched. */
  private waiting: PlayStep[] = [];
  private recording: PlayRecording | null = null;
  private isFetching = false;

  constructor(agreement: Agreement, fetchRecording: () => Promise<PlayRecording>) {
    this.agreement = agreement;
    this.fetchRecording = fetchRecording;
    agreement.listen(() => this.follow());
    this.follow();
  }

  about(facts: PlayFacts): void {
    this.facts = { ...this.facts, ...facts };
    if (this.isAgreed) this.recording?.about(facts);
  }

  note(step: PlayStep): void {
    if (!this.isAgreed) return;
    if (this.recording) this.recording.note(step);
    else if (this.isFetching) this.waiting.push(step);
  }

  private get isAgreed(): boolean {
    return this.agreement.chosen.id === RECORDED.id;
  }

  private follow(): void {
    if (!this.isAgreed) {
      this.waiting = [];
      this.recording?.stop();
    } else if (this.recording) this.begin(this.recording);
    else if (!this.isFetching) void this.fetch();
  }

  private async fetch(): Promise<void> {
    this.isFetching = true;
    const recording = await this.fetchRecording().catch(() => null);
    this.isFetching = false;
    this.recording = recording;
    if (recording && this.isAgreed) this.begin(recording);
    this.waiting = [];
  }

  private begin(recording: PlayRecording): void {
    recording.about(this.facts);
    recording.start();
    for (const step of this.waiting) recording.note(step);
  }
}
