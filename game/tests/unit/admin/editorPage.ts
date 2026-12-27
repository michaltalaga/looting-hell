import { afterEach } from "vitest";
import { EditorApp } from "../../../admin/editor/view/editorApp.ts";
import type { EditorServices, Place } from "../../../admin/editor/view/editorApp.ts";
import type { Workspace } from "../../../admin/editor/workspace.ts";

/** The editor on a page, for the tests of one file: one at a time, taken down after each test. */
class EditorPage {
  readonly root = document.body.appendChild(document.createElement("div"));
  /** Where the editor is: where it was opened, then wherever it went. */
  place: Place | null = null;
  private unmount: (() => void) | null = null;

  /** Opens the editor at a place, in place of the one open before, as `main.ts` does: what was made is read first. */
  async open(workspace: Workspace, at: Place | null, services: EditorServices = {}): Promise<EditorApp> {
    this.close();
    this.place = at;
    const app = new EditorApp(workspace, { get: () => this.place, set: (next) => (this.place = next) }, services);
    await app.readMadeFiles();
    this.unmount = app.mount(this.root);
    return app;
  }

  close(): void {
    this.unmount?.();
    this.unmount = null;
    this.root.replaceChildren();
  }
}

/** Asked for once, at the top of a test file. */
export function editorPage(): EditorPage {
  const page = new EditorPage();
  afterEach(() => page.close());
  return page;
}
