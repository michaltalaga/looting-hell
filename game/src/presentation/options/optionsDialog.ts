import type { OfferedOptions } from "../../application/view/offeredOptions";
import type { OptionsView } from "../../application/view/titleView";
import { button, dialog, title } from "../ui/pieces";
import type { Surface } from "../ui/surface";
import "./optionsDialog.css";
import { optionsPanel } from "./optionsPanel";

/** The game's options over a page that has no bar to open them from, such as the title screen. */
export class OptionsDialog implements OptionsView {
  private readonly page: Surface;
  private readonly options: OfferedOptions;

  constructor(page: Surface, options: OfferedOptions) {
    this.page = page;
    this.options = options;
  }

  open(): void {
    const close = () => this.page.show();
    this.page.show(dialog({ name: "options-dialog", label: "Options", marks: { testid: "options" }, close }, title({}, "Options"), optionsPanel(this.options), button("other", { press: close }, "Done")));
  }
}
