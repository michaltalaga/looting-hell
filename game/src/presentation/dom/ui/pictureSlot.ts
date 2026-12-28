import type { Picture, PictureSize } from "../../ui/piece";
import { el } from "../el";
import type { DrawnWith, Holder } from "./drawn";
import "./pictureSlot.css";
import { Turnable } from "./turnable";

/** How long a place must keep a new size before its picture is taken again to fit it, in milliseconds: a window is dragged through many. */
const RESTED = 250;

/**
 * A place for a picture that is still being taken, wanted for as long as the place is on the page; once it can't be,
 * what stands in for it. A picture made to fit the place is taken again once the place has another size.
 */
export class PictureSlot {
  readonly element = el("span", { className: "picture-pending" });
  private readonly contents: Holder;
  private picture: Picture | null = null;
  /** Lets the player turn round what is pictured, where that can be done. */
  private turnable: Turnable | null = null;

  constructor(holding: DrawnWith["holding"]) {
    this.contents = holding(this.element);
  }

  show(picture: Picture): void {
    if (this.isShown(picture)) return;
    this.picture = picture;
    this.ask(picture);
    if (!picture.stand) return;
    if (this.turnable) this.turnable.turnTo(picture.stand);
    else this.turnable = new Turnable(this.element, picture.stand);
  }

  leave(): void {
    this.turnable?.leave();
    this.contents.leave();
  }

  private ask(picture: Picture): void {
    const laidOut = (isThere: IsThere = () => false) => {
      this.element.classList.add("picture-fitted");
      return whenLaidOut(this.element, isThere, () => this.ask(picture));
    };
    void picture.take({ isWanted: () => this.element.isConnected && this.isShown(picture), sizeNow: () => sizeOf(this.element), laidOut, sharpness: () => window.devicePixelRatio }).then((from) => {
      // One taken for another size, or of what was here before, does until there is one for this.
      if (!this.isShown(picture) || (from === null && this.element.querySelector("img"))) return;
      this.element.classList.remove("picture-pending");
      this.turnable?.showPicture();
      this.contents.show([from === null ? picture.standIn : { kind: "image", from }]);
    });
  }

  private isShown({ of }: Picture): boolean {
    return this.picture?.of.length === of.length && of.every((each, index) => each === this.picture?.of[index]);
  }
}

/** Whether there is a picture of a size already. */
type IsThere = (size: PictureSize) => boolean;

/** How large a place is now; null while it isn't seen. */
const sizeOf = ({ clientWidth: width, clientHeight: height }: HTMLElement): PictureSize | null => (width === 0 ? null : { width, height });

/** How large a place on the page is once it is there and what is round it has settled, or at once if there is a picture of that size, which is then seen as soon as the place is; `outgrown` is called once it has another size. */
function whenLaidOut(slot: HTMLElement, isThere: IsThere, outgrown: () => void): Promise<PictureSize> {
  return new Promise((resolve) => {
    let size: PictureSize | null = null;
    let resting = 0;
    const measure = () => {
      const now = sizeOf(slot);
      if (now === null) return;
      if (size === null) {
        size = now;
        resolve(now);
      } else if (now.width !== size.width || now.height !== size.height) {
        sizes.disconnect();
        outgrown();
      }
    };
    const sizes = new ResizeObserver(() => {
      if (size === null) {
        const first = sizeOf(slot);
        if (first && isThere(first)) measure();
        // What is round it may still make room for it in the same frame.
        else requestAnimationFrame(measure);
      } else {
        window.clearTimeout(resting);
        resting = window.setTimeout(measure, RESTED);
      }
    });
    sizes.observe(slot);
  });
}
