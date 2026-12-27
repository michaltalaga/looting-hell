// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CursorPicture } from "../../../../src/presentation/dom/cursor/cursorPicture";
import { GameCursor } from "../../../../src/presentation/dom/cursor/gameCursor";
import { PaintedCursor } from "../../../../src/presentation/dom/cursor/paintedCursor";
import { PixelCursor } from "../../../../src/presentation/dom/cursor/pixelCursor";
import type { KitPiece } from "../../../../src/presentation/dom/uiKit";

const PLANK: KitPiece = { scaling: "fixed", width: 96, height: 128, cornerWidth: 0, cornerHeight: 0, reach: 0, paper: null, ink: null, accent: null, tip: { x: 6, y: 8 }, looks: new Map([["normal", "/plank.webp"], ["hover", "/lit.webp"]]) };

describe("a painted cursor", () => {
  it("is as long as asked for, whatever its picture's size, and points where that does", () => {
    const { plain, lit } = new PaintedCursor(PLANK).at(64);
    expect(plain).toEqual({ image: 'image-set(url("/plank.webp") 2x)', width: 48, height: 64, tip: { x: 3, y: 4 } });
    expect(lit).toEqual({ ...plain, image: 'image-set(url("/lit.webp") 2x)' });
    expect(new PaintedCursor(PLANK).at(32).plain).toMatchObject({ width: 24, height: 32, tip: { x: 2, y: 2 } });
  });

  it("looks the same over what can be clicked where it has no other look", () => {
    const { plain, lit } = new PaintedCursor({ ...PLANK, looks: new Map([["normal", "/plank.webp"]]) }).at(32);
    expect(lit).toEqual(plain);
  });
});

describe("a cursor in pixel art", () => {
  const FINE = ["a", "ab", "aba", "ab", ".b", ".b"];
  const COARSE = ["a", "ab"];
  const cursor = new PixelCursor({ colours: { a: "#aa0000", b: "#0000bb" }, drawings: [COARSE, FINE] });
  const svgOf = ({ image }: CursorPicture) => new DOMParser().parseFromString(decodeURIComponent(image.slice('url("data:image/svg+xml,'.length, -'")'.length)), "image/svg+xml").documentElement;
  const inkOf = (picture: CursorPicture) => [...svgOf(picture).children].map((path) => [path.getAttribute("fill"), path.getAttribute("d")]);

  it("takes the finest drawing whose pixels come out whole, two of the page's at least", () => {
    // With the line round them the drawings are 8 and 4 pixels long.
    expect(cursor.at(16).plain).toMatchObject({ width: 10, height: 16, tip: { x: 2, y: 2 } });
    expect(cursor.at(24).plain).toMatchObject({ width: 15, height: 24, tip: { x: 3, y: 3 } });
    expect(cursor.at(12).plain).toMatchObject({ width: 12, height: 12, tip: { x: 3, y: 3 } });
    expect(() => cursor.at(15)).toThrow(Error);
  });

  it("is drawn in its colours inside a line of one pixel, which alone is lit over what can be clicked", () => {
    const { plain, lit } = cursor.at(8);
    expect(svgOf(plain).getAttribute("viewBox")).toBe("0 0 4 4");
    const [edge, ...inside] = inkOf(plain);
    expect(inside).toEqual([["#aa0000", "M1 1h1v1h-1ZM1 2h1v1h-1Z"], ["#0000bb", "M2 2h1v1h-1Z"]]);
    expect(edge?.[1]).toBe("M1 0h1v1h-1ZM0 1h1v1h-1ZM2 1h1v1h-1ZM0 2h1v1h-1ZM3 2h1v1h-1ZM1 3h2v1h-2Z");
    const [litEdge, ...litInside] = inkOf(lit);
    expect(litInside).toEqual(inside);
    expect(litEdge?.[1]).toBe(edge?.[1]);
    expect(litEdge?.[0]).not.toBe(edge?.[0]);
  });
});

describe("the cursor over the page", () => {
  const WIDE = 800;
  const HIGH = 600;
  const look = (image: string): CursorPicture => ({ image: `url("/${image}.png")`, width: 20, height: 30, tip: { x: 2, y: 3 } });
  const LOOKS = { plain: look("plain"), lit: look("lit") };
  const root = document.documentElement;
  const asked = (name: string) => root.style.getPropertyValue(name);
  const drawn = () => document.querySelector<HTMLElement>(".drawn-cursor");
  /** What the styles would give what the mouse is over, as jsdom resolves no variables. */
  let over: string;
  const move = (x: number, y: number, pointerType = "mouse") => document.body.dispatchEvent(Object.assign(new MouseEvent("pointermove", { clientX: x, clientY: y, bubbles: true }), { pointerType }));

  beforeEach(() => {
    vi.spyOn(root, "clientWidth", "get").mockReturnValue(WIDE);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(HIGH);
    // jsdom has no popovers.
    HTMLElement.prototype.showPopover = vi.fn();
    over = "--cursor";
    vi.stubGlobal("getComputedStyle", () => ({ cursor: over.startsWith("--") ? asked(over) : over }));
    document.body.replaceChildren();
    new GameCursor(document).wear(LOOKS);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
  });

  it("is the browser's to show, in both its looks, with the system's where it can't", () => {
    move(400, 300);
    expect(asked("--cursor")).toBe('url("/plain.png") 2 3, default');
    expect(asked("--cursor-lit")).toBe('url("/lit.png") 2 3, pointer');
    expect(drawn()).toBeNull();
  });

  it.each([["right", WIDE - 10, 300], ["lower", 400, HIGH - 10], ["left", 1, 300], ["upper", 400, 1]])("is drawn on the page near the window's %s edge, where the browser wouldn't show it, and is the browser's again further in", (_edge, x, y) => {
    move(x, y);
    expect(asked("--cursor")).toBe("none");
    expect(asked("--cursor-lit")).toMatch(/none$/);
    expect(drawn()?.style).toMatchObject({ visibility: "visible", translate: `${x - 2}px ${y - 3}px`, backgroundImage: 'url("/plain.png")' });
    over = "--cursor-lit";
    move(x, y);
    expect(drawn()?.style.backgroundImage).toBe('url("/lit.png")');
    move(400, 300);
    expect(drawn()).toBeNull();
    expect(asked("--cursor")).toBe('url("/plain.png") 2 3, default');
  });

  it("leaves a field to type in there the browser's own sign", () => {
    over = "text";
    move(WIDE - 10, 300);
    expect(drawn()?.style.visibility).toBe("hidden");
  });

  it("goes with the mouse as that leaves the window", () => {
    move(WIDE - 1, 300);
    root.dispatchEvent(new Event("pointerleave"));
    expect(drawn()).toBeNull();
  });

  it("isn't drawn for a finger", () => {
    move(WIDE - 10, 300, "touch");
    expect(drawn()).toBeNull();
  });

  it("changes at once for another, near an edge too", () => {
    const cursor = new GameCursor(document);
    cursor.wear(LOOKS);
    move(WIDE - 10, 300);
    cursor.wear({ plain: look("larger"), lit: look("larger-lit") });
    expect(asked("--cursor")).toContain("/larger.png");
    expect(asked("--cursor-lit")).toContain("/larger-lit.png");
  });
});
