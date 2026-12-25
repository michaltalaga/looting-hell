import type { SoundOptions } from "../../application/sound/soundOptions";
import type { OptionsView } from "../../application/title/titleView";
import { el } from "../dom/elements";
import { SoundPanel } from "./soundPanel";
import "./soundDialog.css";

/** The game's options over a page that has no bar to open them from, such as the title screen. While they are open, keys are theirs alone. */
export class SoundDialog implements OptionsView {
  private readonly host: HTMLElement;
  private readonly options: SoundOptions;

  constructor(host: HTMLElement, options: SoundOptions) {
    this.host = host;
    this.options = options;
  }

  open(): void {
    const page = this.host.ownerDocument;
    const panel = new SoundPanel(this.options);
    const dialog = el(
      "dialog",
      { className: "sound-dialog", attrs: { "aria-label": "Options", "data-testid": "options" } },
      el("h2", {}, "Options"),
      panel.element,
      el("button", { className: "sound-done", attrs: { type: "button" }, onClick: () => dialog.close() }, "Done"),
    );
    const keepKeys = (event: Event) => event.stopPropagation();
    page.addEventListener("keydown", keepKeys, { capture: true });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      page.removeEventListener("keydown", keepKeys, { capture: true });
      panel.dispose();
      dialog.remove();
    });
    this.host.append(dialog);
    dialog.showModal();
  }
}
