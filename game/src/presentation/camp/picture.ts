import { el } from "../dom/elements";
import type { PictureRoom, PictureSize } from "./campScene";
import "./picture.css";

/** How long a place must keep a new size before its picture is taken again to fit it, in milliseconds: a window is dragged through many. */
const RESTED = 250;

/**
 * A place for a picture that is still being taken, wanted for as long as the place is on the page; once it can't be,
 * what stands in for it. A picture made to fit the place is taken again once the place has another size.
 */
export function pictureSlot(className: string, askFor: (room: PictureRoom) => Promise<string | null>, standIn: () => Element): HTMLElement {
  const slot = el("span", { className: `${className} picture-pending` });
  const laidOut = () => {
    slot.classList.add("picture-fitted");
    return sizeOf(slot, ask);
  };
  const ask = (): void => {
    void askFor({ isWanted: () => slot.isConnected, laidOut }).then((url) => {
      // One taken for another size does until there is one for this.
      if (url === null && slot.querySelector("img")) return;
      slot.classList.remove("picture-pending");
      slot.replaceChildren(url === null ? standIn() : el("img", { attrs: { src: url, alt: "", draggable: "false" } }));
    });
  };
  ask();
  return slot;
}

/** How large a place on the page is once it is there and what is round it has settled; `outgrown` is called once it has another size. */
function sizeOf(slot: HTMLElement, outgrown: () => void): Promise<PictureSize> {
  return new Promise((resolve) => {
    let size: PictureSize | null = null;
    let resting = 0;
    const measure = () => {
      const now = { width: slot.clientWidth, height: slot.clientHeight };
      if (now.width === 0) return;
      if (size === null) {
        size = now;
        resolve(now);
      } else if (now.width !== size.width || now.height !== size.height) {
        sizes.disconnect();
        outgrown();
      }
    };
    const sizes = new ResizeObserver(() => {
      // What is round it may still make room for it in the same frame.
      if (size === null) requestAnimationFrame(measure);
      else {
        window.clearTimeout(resting);
        resting = window.setTimeout(measure, RESTED);
      }
    });
    sizes.observe(slot);
  });
}
