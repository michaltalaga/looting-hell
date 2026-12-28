import type { ClientModel } from "../../application/view/viewModel";
import { el } from "../dom/elements";

/** What is laid over whoever had the mission done: who they are, what they wait for, and once they have heard of it, what comes of that. */
export class ClientTag {
  readonly element: HTMLElement;
  private readonly model: ClientModel;
  private readonly says: HTMLElement;

  constructor(model: ClientModel) {
    this.model = model;
    this.says = el("span", { className: "client-says", attrs: { "aria-live": "polite" } }, model.waits);
    this.element = el(
      "div",
      { className: "client-tag", attrs: { "data-testid": "client", role: "group", "aria-label": `${model.name}, ${model.trade.toLowerCase()}` } },
      el("span", { className: "plate" }, el("span", { className: "plate-name" }, model.name), this.says),
    );
  }

  /** They have heard how it went. */
  answer(): void {
    this.says.textContent = this.model.verdict;
    this.element.classList.add(this.model.isServed ? "served" : "refuses");
  }
}
