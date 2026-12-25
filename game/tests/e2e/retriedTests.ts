import { CHECKED_OUT_IN, warningAt } from "../workflowWarning.ts";
import type { Reporter, Suite, TestCase } from "@playwright/test/reporter";

/** The warning that shows a test on the run's page, at its line; `root` is the folder the repository is checked out in. */
const warningFor = (test: TestCase, root: string): string => warningAt(test.location, "Passed only on a retry", test.titlePath().filter(Boolean).join(" › "), root);

/**
 * Shows each test that failed and then passed on a retry as a warning on the CI run's page, so a retry never hides
 * a test that has grown too slow. Says nothing when no test needed one.
 */
export default class RetriedTests implements Reporter {
  private suite: Suite | undefined;
  private readonly root: string;
  private readonly print: (line: string) => void;

  constructor({ root = CHECKED_OUT_IN, print = console.log }: { root?: string; print?: (line: string) => void } = {}) {
    this.root = root;
    this.print = print;
  }

  onBegin(_config: unknown, suite: Suite): void {
    this.suite = suite;
  }

  onEnd(): void {
    const retried = this.suite?.allTests().filter((test) => test.outcome() === "flaky") ?? [];
    for (const test of retried) this.print(warningFor(test, this.root));
  }

  /** Leaves the progress of the run to the list reporter beside it. */
  printsToStdio(): boolean {
    return false;
  }
}
