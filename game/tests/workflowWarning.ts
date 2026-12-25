import { relative } from "node:path";

/** The folder the repository is checked out in, which GitHub names a file from. */
export const CHECKED_OUT_IN = process.env["GITHUB_WORKSPACE"] ?? process.cwd();

const escapeMarks = (text: string, marks: RegExp) => text.replace(marks, (mark) => `%${mark.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
/** Text made safe as the message of a GitHub workflow command, whose own marks are `%` and line ends. */
const asMessage = (text: string) => escapeMarks(text, /[%\r\n]/g);
/** Text made safe as a property of one, where `:` and `,` are marks too. */
const asProperty = (text: string) => escapeMarks(text, /[%\r\n:,]/g);

/** The workflow command that, once printed, shows a warning on the CI run's page, at a line of a file. */
export function warningAt({ file, line }: { readonly file: string; readonly line: number }, title: string, message: string, root = CHECKED_OUT_IN): string {
  return `::warning title=${asProperty(title)},file=${asProperty(relative(root, file))},line=${line}::${asMessage(message)}`;
}
