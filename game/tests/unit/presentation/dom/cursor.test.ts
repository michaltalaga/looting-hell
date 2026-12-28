// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CursorPicture } from "../../../../src/presentation/dom/cursor/cursorPicture";
import { GameCursor } from "../../../../src/presentation/dom/cursor/gameCursor";
import { PaintedCursor } from "../../../../src/presentation/dom/cursor/paintedCursor";
import { PixelCursor } from "../../../../src/presentation/dom/cursor/pixelCursor";
import type { KitPiece } from "../../../../src/presentation/dom/uiKit";

const PLANK: KitPiece = { scaling: "fixed", width: 96, height: 128, cornerWidth: 0, cornerHeight: 0, reach: 0, paper: null, ink: null, accent: null, tip: { x: 6, y: 8 }, looks: new Map([["normal", "/plank.webp"], ["hover", "/lit.webp"]]) };
const HAND: KitPiece = { ...PLANK, width: 128, height: 128, tip: { x: 40, y: 8 }, looks: new Map([["normal", "/hand.webp"], ["hover", "/lit-hand.webp"]]) };

const SWORD: KitPiece = { ...PLANK, width: 128, height: 64, looks: new Map([["normal", "/sword.webp"], ["hover", "/lit-sword.webp"]]) };
const RING: KitPiece = { ...PLANK, width: 128, height: 128, tip: { x: 64, y: 64 }, looks: new Map([["normal", "/ring.webp"], ["hover", "/lit-ring.webp"]]) };
const PIECES = { arrow: PLANK, hand: HAND, strike: SWORD, shoot: RING };

describe("a painted cursor", () => {
  it("is as long as asked for, whatever its picture's size, and points where that does", () => {
    const { plain, lit } = new PaintedCursor(PIECES).at(64);
    expect(plain).toEqual({ image: 'image-set(url("/plank.webp") 2x)', width: 48, height: 64, tip: { x: 3, y: 4 } });
    expect(lit).toEqual({ ...plain, image: 'image-set(url("/lit.webp") 2x)' });
    expect(new PaintedCursor(PIECES).at(32).plain).toMatchObject({ width: 24, height: 32, tip: { x: 2, y: 2 } });
  });

  it("turns into a hand lit up over things, as long as itself, with a tip of its own", () => {
    expect(new PaintedCursor(PIECES).at(64).hand).toEqual({ image: 'image-set(url("/lit-hand.webp") 2x)', width: 64, height: 64, tip: { x: 20, y: 4 } });
  });

  it("turns into another shape over an enemy to strike and over one to shoot at, each lit up", () => {
    const { strike, shoot } = new PaintedCursor(PIECES).at(64);
    expect(strike).toEqual({ image: 'image-set(url("/lit-sword.webp") 2x)', width: 64, height: 32, tip: { x: 3, y: 4 } });
    expect(shoot).toEqual({ image: 'image-set(url("/lit-ring.webp") 2x)', width: 64, height: 64, tip: { x: 32, y: 32 } });
  });

  it("looks as it always does over what can be clicked and over things where it has no other look", () => {
    const plainly = (piece: KitPiece): KitPiece => ({ ...piece, looks: new Map([...piece.looks].slice(0, 1)) });
    const { plain, lit, hand } = new PaintedCursor({ ...PIECES, arrow: plainly(PLANK), hand: plainly(HAND) }).at(32);
    expect(lit).toEqual(plain);
    expect(hand.image).toContain("/hand.webp");
  });
});

describe("a cursor in pixel art", () => {
  const FINE = ["a", "ab", "aba", "ab", ".b", ".b"];
  const COARSE = ["a", "ab"];
  const HAND_ROWS = [[".b", "aab", ".a", ".a", ".a", ".a"], ["ab", "ab"]];
  const RING_ROWS = [["aaaaaa", "a....b", "a....b", "a....b", "a....b", "bbbbbb"], ["ab", "ab"]];
  const cursor = new PixelCursor({
    colours: { a: "#aa0000", b: "#0000bb" },
    shapes: { arrow: { drawings: [COARSE, FINE] }, hand: { drawings: HAND_ROWS }, strike: { drawings: HAND_ROWS }, shoot: { drawings: RING_ROWS, isLaidRound: true } },
  });
  const svgOf = ({ image }: CursorPicture) => new DOMParser().parseFromString(decodeURIComponent(image.slice('url("data:image/svg+xml,'.length, -'")'.length)), "image/svg+xml").documentElement;
  const inkOf = (picture: CursorPicture) => [...svgOf(picture).children].map((path) => [path.getAttribute("fill"), path.getAttribute("d")]);

  it("takes the finest drawing whose pixels come out whole, two of the page's at least", () => {
    // With the line round them the drawings are 8 and 4 pixels long.
    expect(cursor.at(16).plain).toMatchObject({ width: 10, height: 16, tip: { x: 2, y: 2 } });
    expect(cursor.at(24).plain).toMatchObject({ width: 15, height: 24, tip: { x: 3, y: 3 } });
    expect(cursor.at(12).plain).toMatchObject({ width: 12, height: 12, tip: { x: 3, y: 3 } });
    expect(() => cursor.at(15)).toThrow(Error);
  });

  it("turns into a hand of the same material, lit up, that points with the end of its first finger", () => {
    const { hand, lit } = cursor.at(16);
    expect(hand).toMatchObject({ width: 10, height: 16, tip: { x: 4, y: 2 } });
    const [litEdge, ...inside] = inkOf(hand);
    expect(litEdge?.[0]).toBe(inkOf(lit)[0]?.[0]);
    expect(inside.map(([colour]) => colour)).toEqual(["#aa0000", "#0000bb"]);
    expect(cursor.at(12).hand).toMatchObject({ width: 12, height: 12 });
  });

  it("points with the middle of what is laid round an enemy, and is lit up in one colour over whomever one attacks, in another over things", () => {
    const { shoot, strike, hand } = cursor.at(16);
    expect(shoot).toMatchObject({ width: 16, height: 16, tip: { x: 8, y: 8 } });
    expect(strike.tip).toEqual(hand.tip);
    const [shootEdge, strikeEdge, handEdge] = [shoot, strike, hand].map((picture) => inkOf(picture)[0]?.[0]);
    expect(shootEdge).toBe(strikeEdge);
    expect(strikeEdge).not.toBe(handEdge);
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
  const LOOKS = { plain: look("plain"), lit: look("lit"), hand: { ...look("hand"), width: 40, tip: { x: 12, y: 3 } }, strike: look("strike"), shoot: { ...look("shoot"), tip: { x: 10, y: 15 } } };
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
    HTMLElement.prototype.hidePopover = vi.fn();
    over = "--cursor";
    vi.stubGlobal("getComputedStyle", () => ({ cursor: over.startsWith("--") ? asked(over) : over }));
    document.body.replaceChildren();
    new GameCursor(document).wear(LOOKS);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
    delete (HTMLElement.prototype as Partial<HTMLElement>).hidePopover;
  });

  it("is the browser's to show, in all its looks, with the system's where it can't", () => {
    move(400, 300);
    expect(asked("--cursor")).toBe('url("/plain.png") 2 3, default');
    expect(asked("--cursor-lit")).toBe('url("/lit.png") 2 3, pointer');
    expect(asked("--cursor-hand")).toBe('url("/hand.png") 12 3, pointer');
    expect(asked("--cursor-strike")).toBe('url("/strike.png") 2 3, crosshair');
    expect(asked("--cursor-shoot")).toBe('url("/shoot.png") 10 15, crosshair');
    expect(drawn()).toBeNull();
  });

  it.each([["right", WIDE - 10, 300], ["lower", 400, HIGH - 10], ["left", 1, 300], ["upper", 400, 1]])("is drawn on the page near the window's %s edge, where the browser wouldn't show it, and is the browser's again further in", (_edge, x, y) => {
    move(x, y);
    for (const name of ["--cursor", "--cursor-lit", "--cursor-hand", "--cursor-strike", "--cursor-shoot"]) expect(asked(name)).toMatch(/none$/);
    expect(drawn()?.style).toMatchObject({ visibility: "visible", translate: `${x - 2}px ${y - 3}px`, backgroundImage: 'url("/plain.png")' });
    over = "--cursor-lit";
    move(x, y);
    expect(drawn()?.style.backgroundImage).toBe('url("/lit.png")');
    move(400, 300);
    expect(drawn()).toBeNull();
    expect(asked("--cursor")).toBe('url("/plain.png") 2 3, default');
  });

  it("changes there too as what is under a resting mouse turns into something else", async () => {
    move(WIDE - 10, 300);
    over = "--cursor-hand";
    await expect.poll(() => drawn()?.style).toMatchObject({ backgroundImage: 'url("/hand.png")', width: "40px", translate: `${WIDE - 10 - 12}px 297px` });
  });

  it("is drawn there with its middle over an enemy to shoot at", () => {
    over = "--cursor-shoot";
    move(WIDE - 10, 300);
    expect(drawn()?.style).toMatchObject({ backgroundImage: 'url("/shoot.png")', translate: `${WIDE - 10 - 10}px 285px` });
  });

  it("is drawn on the page from where any of its looks would stick out of the window", () => {
    move(WIDE - 25, 300);
    expect(drawn()?.style.backgroundImage).toBe('url("/plain.png")');
  });

  it("stays over what opens over the page meanwhile, such as a tooltip", () => {
    const opens = (what: Element) => what.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" }));
    const tooltip = document.body.appendChild(document.createElement("div"));
    move(WIDE - 10, 300);
    const shows = vi.fn();
    HTMLElement.prototype.showPopover = shows;
    opens(tooltip);
    expect(shows.mock.contexts).toContain(drawn());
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
    cursor.wear({ plain: look("larger"), lit: look("larger-lit"), hand: look("larger-hand"), strike: look("larger-strike"), shoot: look("larger-shoot") });
    expect(asked("--cursor")).toContain("/larger.png");
    expect(asked("--cursor-lit")).toContain("/larger-lit.png");
    expect(asked("--cursor-hand")).toContain("/larger-hand.png");
    expect(asked("--cursor-strike")).toContain("/larger-strike.png");
    expect(asked("--cursor-shoot")).toContain("/larger-shoot.png");
  });
});
