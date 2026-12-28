import type { PictureSize, Turntable } from "../../ui/piece";
import "./turnable.css";

/** How far somebody is turned by each pixel of a drag, in degrees: right round by a drag about as long as their card is wide. */
const DEGREES_PER_PIXEL = 1;

/** Has whoever is pictured stand there to be turned round; null where they can't. */
type Stand = () => Promise<Turntable | null>;

/**
 * Lets whoever is pictured in a place be turned round by a drag across it. They are made ready as the mouse comes over
 * the place, so that they follow the first drag, and stay until another is pictured there.
 */
export class Turnable {
  private readonly place: HTMLElement;
  private readonly canvas = document.createElement("canvas");
  private stand: Stand;
  private table: Promise<Turntable | null> | null = null;
  private turned = 0;
  /** Where the pointer that turns them is, across the window. */
  private heldAt: number | null = null;
  /** The turn being drawn, and whether they were turned further since. */
  private isDrawing = false;
  private isBehind = false;

  constructor(place: HTMLElement, stand: Stand) {
    this.place = place;
    this.stand = stand;
    place.classList.add("turnable");
    place.addEventListener("pointerenter", () => void (this.table ?? this.draw()));
    place.addEventListener("pointerdown", ({ pointerId, clientX }) => {
      place.setPointerCapture(pointerId);
      this.heldAt = clientX;
    });
    place.addEventListener("pointermove", ({ clientX }) => {
      if (this.heldAt === null || clientX === this.heldAt) return;
      this.turned += (clientX - this.heldAt) * DEGREES_PER_PIXEL;
      this.heldAt = clientX;
      void this.draw();
    });
    place.addEventListener("lostpointercapture", () => (this.heldAt = null));
  }

  /** Another is pictured there from now on, seen from the front to begin with. */
  turnTo(stand: Stand): void {
    this.leave();
    this.stand = stand;
    this.turned = 0;
  }

  /** Makes room for the picture itself again. */
  showPicture(): void {
    this.canvas.remove();
  }

  /** Lets whoever stood there go. */
  leave(): void {
    this.showPicture();
    void this.table?.then((stood) => stood?.leave());
    this.table = null;
  }

  private async draw(): Promise<void> {
    this.isBehind = this.isDrawing;
    if (this.isDrawing) return;
    this.isDrawing = true;
    try {
      const size: PictureSize = { width: this.place.clientWidth, height: this.place.clientHeight };
      const table = (this.table ??= this.stand());
      const stood = await table;
      await stood?.draw(this.turned, this.canvas, size);
      if (stood && this.table === table && this.turned !== 0 && this.canvas.parentNode !== this.place) this.place.replaceChildren(this.canvas);
    } catch (error) {
      console.warn("Nobody could be turned round", error);
      this.isBehind = false;
    } finally {
      this.isDrawing = false;
    }
    if (this.isBehind) await this.draw();
  }
}
