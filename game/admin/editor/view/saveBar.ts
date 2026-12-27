import type { AfterSave } from "../afterSave.ts";
import { messageOf } from "../messageOf.ts";
import type { SaveResult, Workspace } from "../workspace.ts";
import { button, h } from "./dom.ts";
import { pageLinks } from "./pageLinks.ts";
import type { PageLink } from "./pageLinks.ts";

/** What shows one page of the editor over something else, such as the game: the page then has no menu, and is left when done with. */
export interface EditorFrame {
  /** Puts the editor away, telling whether anything was saved in it. */
  close(saved: boolean): void;
}

/** What the bar needs of the page around it. */
export interface BarHost {
  readonly afterSave: AfterSave | null;
  readonly frame: EditorFrame | null;
  /** The tool's other pages. */
  readonly links: readonly PageLink[];
  /** What the page shown is called, over a page that has no menu to tell where it is. */
  placeName(): string;
  discard(): void;
  bringBack(): void;
}

/** The bar over the page: how much isn't saved, the buttons that save and discard, and what came of it. */
export class SaveBar {
  readonly element = h("header", { className: "bar" });
  private readonly workspace: Workspace;
  private readonly host: BarHost;
  private status = "";
  /** How many times something was saved from this page. */
  private saves = 0;
  /** Whether what the last save asks for couldn't be done, and may be tried again. */
  private isUnfinished = false;

  constructor(workspace: Workspace, host: BarHost) {
    this.workspace = workspace;
    this.host = host;
  }

  /** Says this in the bar until something else is to be said; nothing for "". */
  say(words: string): void {
    this.status = words;
    this.draw();
  }

  async save(): Promise<void> {
    const result = await this.workspace.save();
    const said = wordsFor(result);
    this.say(said);
    if (result.kind === "saved" && (result.count > 0 || this.isUnfinished)) await this.follow(said);
  }

  /** Has done what a save asks for, telling how it goes, then leaves a page shown over something else, unless there is more to save by then. */
  private async follow(saved: string): Promise<void> {
    const save = (this.saves += 1);
    this.isUnfinished = false;
    const tell = (words: string) => {
      if (save === this.saves) this.say(words);
    };
    const failed = await (this.host.afterSave?.run(tell) ?? Promise.resolve(null)).catch(messageOf);
    if (save === this.saves) this.isUnfinished = failed !== null;
    tell(failed === null ? saved : `Saved, but not all of it shows yet: ${failed}`);
    if (failed === null && save === this.saves && this.workspace.unsavedCount() === 0) this.leave();
  }

  /** Leaves a page shown over something else, dropping what isn't saved. */
  leave(): void {
    this.host.frame?.close(this.saves > 0);
  }

  draw(): void {
    const { frame, links } = this.host;
    const unsaved = this.workspace.unsavedCount();
    const isRetry = this.isUnfinished && unsaved === 0;
    const save = button(isRetry ? "Try again" : "Save", () => void this.save(), { className: "primary", attrs: { "aria-keyshortcuts": "Control+S" } });
    save.disabled = (unsaved === 0 && !isRetry) || this.workspace.problems().length > 0;
    const back = this.wayBack(unsaved > 0);
    this.element.replaceChildren(
      h("h1", {}, frame ? this.host.placeName() : this.workspace.content.title),
      ...(frame ? [] : pageLinks(links)),
      h("span", { className: "status", attrs: { "data-testid": "status", role: "status" } }, this.status),
      h("span", { className: unsaved > 0 ? "unsaved" : "unsaved none", attrs: { "data-testid": "unsaved" } }, unsaved === 0 ? "All saved" : unsaved === 1 ? "1 unsaved change" : `${unsaved} unsaved changes`),
      ...(back ? [back] : []),
      save,
    );
  }

  /** The button beside Save: out of a page shown over something else, back to what was last saved, or back from there. */
  private wayBack(isEdited: boolean): HTMLElement | null {
    if (this.host.frame) return button(isEdited ? "Cancel" : "Close", () => this.leave());
    if (isEdited) return button("Discard", () => this.host.discard(), { attrs: { title: "Goes back to what was last saved, on every page" } });
    return this.workspace.canBringBack ? button("Undo discard", () => this.host.bringBack()) : null;
  }
}

function wordsFor(result: SaveResult): string {
  if (result.kind === "refused") return "Not saved: fix the problems first.";
  if (result.kind === "failed") return `Not saved: ${result.error}`;
  if (result.count === 0) return "Saved.";
  return result.count === 1 ? "Saved 1 file change." : `Saved ${result.count} file changes.`;
}
