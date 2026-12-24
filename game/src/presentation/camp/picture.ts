import { el } from "../dom/elements";

/** A place for a picture that is still being taken; once it can't be, what stands in for it. */
export function pictureSlot(className: string, picture: Promise<string | null>, standIn: () => Element): HTMLElement {
  const slot = el("span", { className: `${className} picture-pending` });
  void picture.then((url) => {
    slot.classList.remove("picture-pending");
    slot.append(url === null ? standIn() : el("img", { attrs: { src: url, alt: "", draggable: "false" } }));
  });
  return slot;
}
