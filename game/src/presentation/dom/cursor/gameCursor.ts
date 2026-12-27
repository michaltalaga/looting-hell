import { el } from "../elements";
import type { CursorLooks, CursorPicture } from "./cursorPicture";
import "./gameCursor.css";

/** What the styles ask for (`gameCursor.css`): the cursor, and the one over whatever a click does something to. */
const PLAIN = "--cursor";
const LIT = "--cursor-lit";

/** This near the window's edge, in page pixels, a picture may count as sticking out of it. */
const SLACK = 2;
/** The lit cursor where it isn't to be seen: a clear picture, which tells it from the plain one. */
const CLEAR = 'url("data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7")';

/**
 * The game's own cursor, over the whole page. A browser shows a page's cursor only where all of its picture is inside
 * the window, and the system's arrow elsewhere; so near the window's edges the game hides the cursor and draws it on the page itself.
 */
export class GameCursor {
  private readonly page: Document;
  private readonly drawn = el("div", { className: "drawn-cursor", attrs: { popover: "manual", "aria-hidden": "true" } });
  private worn: CursorLooks | null = null;
  private isAtEdge = false;

  constructor(page: Document) {
    this.page = page;
    // Heard before anything on the page, which may keep the mouse to itself.
    page.addEventListener("pointermove", (event) => this.follow(event), { capture: true });
    page.documentElement.addEventListener("pointerleave", () => this.leaveEdge());
  }

  wear(looks: CursorLooks): void {
    this.worn = looks;
    this.leaveEdge();
    this.set(cursorOf(looks.plain, "default"), cursorOf(looks.lit, "pointer"));
  }

  private follow({ clientX: x, clientY: y, pointerType, target }: PointerEvent): void {
    if (!this.worn || pointerType !== "mouse" || !(target instanceof Element) || !this.sticksOut(this.worn.plain, x, y)) return this.leaveEdge();
    if (!this.isAtEdge) {
      this.isAtEdge = true;
      this.set("none", `${CLEAR}, none`);
      this.page.body.append(this.drawn);
      // Over whatever else lies over the page, a dialog too.
      this.drawn.showPopover();
    }
    const { cursor } = getComputedStyle(target);
    const shown = cursor === "none" ? this.worn.plain : cursor.includes("url(") ? this.worn.lit : null;
    // Over a field to type in the browser has a sign of its own.
    this.drawn.style.visibility = shown ? "visible" : "hidden";
    if (!shown) return;
    this.drawn.style.backgroundImage = shown.image;
    this.drawn.style.width = `${shown.width}px`;
    this.drawn.style.height = `${shown.height}px`;
    this.drawn.style.translate = `${x - shown.tip.x}px ${y - shown.tip.y}px`;
  }

  private sticksOut({ width, height, tip }: CursorPicture, x: number, y: number): boolean {
    const { clientWidth, clientHeight } = this.page.documentElement;
    const [left, top] = [x - tip.x, y - tip.y];
    return left < SLACK || top < SLACK || left + width > clientWidth - SLACK || top + height > clientHeight - SLACK;
  }

  private leaveEdge(): void {
    if (!this.isAtEdge || !this.worn) return;
    this.isAtEdge = false;
    this.drawn.remove();
    this.set(cursorOf(this.worn.plain, "default"), cursorOf(this.worn.lit, "pointer"));
  }

  private set(plain: string, lit: string): void {
    this.page.documentElement.style.setProperty(PLAIN, plain);
    this.page.documentElement.style.setProperty(LIT, lit);
  }
}

/** A cursor as a style takes it, with the system's own for a browser that can't show it. */
const cursorOf = ({ image, tip }: CursorPicture, otherwise: string): string => `${image} ${tip.x} ${tip.y}, ${otherwise}`;
