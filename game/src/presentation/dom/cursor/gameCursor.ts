import { el } from "../elements";
import type { CursorLook, CursorLooks, CursorPicture } from "./cursorPicture";
import "./gameCursor.css";

/** What the styles ask for each of the cursor's looks by (`gameCursor.css`), and the system's own for a browser that can't show it. */
const ASKED: Readonly<Record<CursorLook, { readonly variable: string; readonly otherwise: string }>> = {
  plain: { variable: "--cursor", otherwise: "default" },
  lit: { variable: "--cursor-lit", otherwise: "pointer" },
  hand: { variable: "--cursor-hand", otherwise: "pointer" },
  strike: { variable: "--cursor-strike", otherwise: "crosshair" },
  shoot: { variable: "--cursor-shoot", otherwise: "crosshair" },
};
const LOOKS = Object.keys(ASKED) as readonly CursorLook[];

/** This near the window's edge, in page pixels, a picture may count as sticking out of it. */
const SLACK = 2;
/** A look where it isn't to be seen: a clear picture, whose address ends with a sign of which look it stands for. */
const clear = (look: CursorLook) => `url("data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7${signOf(look)}"), none`;
const signOf = (look: CursorLook) => `#${look}`;

/**
 * The game's own cursor, over the whole page. A browser shows a page's cursor only where all of its picture is inside
 * the window, and the system's arrow elsewhere; so near the window's edges the game hides the cursor and draws it on the page itself.
 */
export class GameCursor {
  private readonly page: Document;
  private readonly drawn = el("div", { className: "drawn-cursor", attrs: { popover: "manual", "aria-hidden": "true" } });
  private worn: CursorLooks | null = null;
  /** Where the mouse is near the window's edge, and what it is over; null further in. */
  private atEdge: { readonly x: number; readonly y: number; readonly over: Element } | null = null;
  private nextDrawing = 0;

  constructor(page: Document) {
    this.page = page;
    // Heard before anything on the page, which may keep the mouse to itself.
    page.addEventListener("pointermove", (event) => this.follow(event), { capture: true });
    page.documentElement.addEventListener("pointerleave", () => this.leaveEdge());
    page.addEventListener("toggle", (event) => this.stayOnTop(event), { capture: true });
  }

  wear(looks: CursorLooks): void {
    this.worn = looks;
    this.leaveToBrowser(looks);
  }

  private follow({ clientX: x, clientY: y, pointerType, target }: PointerEvent): void {
    const { worn } = this;
    if (!worn || pointerType !== "mouse" || !(target instanceof Element) || !LOOKS.some((look) => this.sticksOut(worn[look], x, y))) return this.leaveEdge();
    const wasAtEdge = this.atEdge !== null;
    this.atEdge = { x, y, over: target };
    if (wasAtEdge) return this.draw();
    for (const look of LOOKS) this.set(look, clear(look));
    this.page.body.append(this.drawn);
    // Over whatever else lies over the page, a dialog too.
    this.drawn.showPopover();
    this.drawOn();
  }

  /** What opens over the page now, such as a tooltip, lies over what opened before it, the cursor among it: so that opens anew. */
  private stayOnTop({ target, newState }: ToggleEvent): void {
    if (!this.atEdge || target === this.drawn || newState !== "open") return;
    this.drawn.hidePopover();
    this.drawn.showPopover();
  }

  /** Draws it frame by frame for as long as it is at the edge: what the mouse is over may turn into something else while it rests, as a board that moves under it does. */
  private drawOn(): void {
    this.draw();
    this.nextDrawing = requestAnimationFrame(() => this.drawOn());
  }

  private draw(): void {
    if (!this.worn || !this.atEdge) return;
    const { x, y, over } = this.atEdge;
    const { cursor } = getComputedStyle(over);
    // Over a field to type in the browser has a sign of its own.
    const look = LOOKS.find((each) => cursor.includes(signOf(each)));
    this.drawn.style.visibility = look ? "visible" : "hidden";
    if (!look) return;
    const { image, width, height, tip } = this.worn[look];
    this.drawn.style.backgroundImage = image;
    this.drawn.style.width = `${width}px`;
    this.drawn.style.height = `${height}px`;
    this.drawn.style.translate = `${x - tip.x}px ${y - tip.y}px`;
  }

  private sticksOut({ width, height, tip }: CursorPicture, x: number, y: number): boolean {
    const { clientWidth, clientHeight } = this.page.documentElement;
    const [left, top] = [x - tip.x, y - tip.y];
    return left < SLACK || top < SLACK || left + width > clientWidth - SLACK || top + height > clientHeight - SLACK;
  }

  private leaveEdge(): void {
    if (this.atEdge && this.worn) this.leaveToBrowser(this.worn);
  }

  private leaveToBrowser(looks: CursorLooks): void {
    this.atEdge = null;
    cancelAnimationFrame(this.nextDrawing);
    this.drawn.remove();
    for (const look of LOOKS) this.set(look, `${looks[look].image} ${looks[look].tip.x} ${looks[look].tip.y}, ${ASKED[look].otherwise}`);
  }

  private set(look: CursorLook, cursor: string): void {
    this.page.documentElement.style.setProperty(ASKED[look].variable, cursor);
  }
}
