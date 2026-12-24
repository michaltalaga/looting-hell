import { el } from "../dom/elements";
import type { Wanted } from "./campScene";

/** A place for a picture that is still being taken, wanted for as long as the place is on the page; once it can't be, what stands in for it. */
export function pictureSlot(className: string, askFor: (wanted: Wanted) => Promise<string | null>, standIn: () => Element): HTMLElement {
  const slot = el("span", { className: `${className} picture-pending` });
  void askFor(() => slot.isConnected).then((url) => {
    slot.classList.remove("picture-pending");
    slot.append(url === null ? standIn() : el("img", { attrs: { src: url, alt: "", draggable: "false" } }));
  });
  return slot;
}
