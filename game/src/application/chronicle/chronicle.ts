import type { Step } from "../../domain/steps";

/** How it all stood after one of these steps. */
export type Rebuild<S, State> = (steps: readonly S[], number: number) => State;

/** Every step of a campaign or a battle being played, for going back to any of them. */
export class Chronicle<S extends Step<unknown>, State> {
  private readonly rebuild: Rebuild<S, State>;
  private readonly kept: S[] = [];

  constructor(rebuild: Rebuild<S, State>, steps: readonly S[] = []) {
    this.rebuild = rebuild;
    for (const step of steps) this.add(step);
  }

  get steps(): readonly S[] {
    return this.kept;
  }

  /** Adds the next step. One that doesn't follow the last kept is left out: those between weren't kept, so it couldn't be gone back to. */
  add(step: S): void {
    if (step.number === this.kept.length + 1) this.kept.push(step);
  }

  /** How it all stood after a step. */
  stateAfter(number: number): State {
    return this.rebuild(this.kept, number);
  }
}
