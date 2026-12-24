import { relative } from "node:path";
import type { Reporter, Suite, TestCase } from "@playwright/test/reporter";

const escapeMarks = (text: string, marks: RegExp) => text.replace(marks, (mark) => `%${mark.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
/** Text made safe as the message of a GitHub workflow command, whose own marks are `%` and line ends. */
const asMessage = (text: string) => escapeMarks(text, /[%\r\n]/g);
/** Text made safe as a property of one, where `:` and `,` are marks too. */
const asProperty = (text: string) => escapeMarks(text, /[%\r\n:,]/g);

/** The workflow command that shows a test on the run's page as a warning, at its line; `root` is the folder the repository is checked out in. */
function warningFor(test: TestCase, root: string): string {
  const { file, line } = test.location;
  return `::warning title=Passed only on a retry,file=${asProperty(relative(root, file))},line=${line}::${asMessage(test.titlePath().filter(Boolean).join(" › "))}`;
}

/**
 * Shows each test that failed and then passed on a retry as a warning on the CI run's page, so a retry never hides
 * a test that has grown too slow. Says nothing when no test needed one.
 */
export default class RetriedTests implements Reporter {
  private suite: Suite | undefined;
  private readonly root: string;
  private readonly print: (line: string) => void;

  constructor({ root = process.env["GITHUB_WORKSPACE"] ?? process.cwd(), print = console.log }: { root?: string; print?: (line: string) => void } = {}) {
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
