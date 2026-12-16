/** When remains count as come to rest, so their physics can stop. */
export interface RestRule {
  /** Slower than this, in metres a second, counts as still. */
  readonly stillSpeed: number;
  /** Still for this long, in seconds, counts as at rest. */
  readonly stillFor: number;
  /** After this long in the air, in seconds, remains are slowed down hard so they come to rest. */
  readonly calmAfter: number;
  /** After this long in the air, in seconds, remains are put to rest anyway, so the cost stays bounded. */
  readonly longest: number;
}

/** What flying remains should do after a step: fly on, be slowed down, or come to rest. */
export type RestState = "fly" | "calm" | "rest";

/** Watches one fighter's remains from the moment they start flying. */
export class RestWatch {
  private readonly rule: RestRule;
  private age = 0;
  private still = 0;

  constructor(rule: RestRule) {
    this.rule = rule;
  }

  /** Counts `seconds` more of flight at `topSpeed`, and says what the remains should do now. */
  check(seconds: number, topSpeed: number): RestState {
    const before = this.age;
    this.age += seconds;
    this.still = topSpeed < this.rule.stillSpeed ? this.still + seconds : 0;
    if (this.still >= this.rule.stillFor || this.age >= this.rule.longest) return "rest";
    return before < this.rule.calmAfter && this.age >= this.rule.calmAfter ? "calm" : "fly";
  }

  /** Starts counting again, as when the remains are hit once more. */
  restart(): void {
    this.age = 0;
    this.still = 0;
  }
}
