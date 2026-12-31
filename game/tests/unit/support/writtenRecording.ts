import type { PlayFacts, PlayRecording, PlayStep } from "../../../src/domain/ports/playRecorder";

/** Writes down what it is told, in order. */
export class WrittenRecording implements PlayRecording {
  readonly told: string[] = [];
  readonly steps: PlayStep[] = [];
  facts: PlayFacts = {};

  start(): void {
    this.told.push("start");
  }

  stop(): void {
    this.told.push("stop");
  }

  about(facts: PlayFacts): void {
    this.facts = { ...this.facts, ...facts };
    this.told.push("about");
  }

  note(step: PlayStep): void {
    this.steps.push(step);
    this.told.push(step.name);
  }
}
