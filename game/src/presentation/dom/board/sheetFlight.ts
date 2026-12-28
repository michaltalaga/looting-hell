import { eased, shareOf } from "../../../domain/shares";
import type { SheetSight } from "../../board/missionBoardView";
import type { Corners } from "../../space/perspective";
import { pointSeenAt, seenAt, sightOfSquare } from "../../space/perspective";
import type { Spot } from "../../space/spot";

/**
 * When, as a share of the way to the board, these sheets take over from the ones nailed to it: fading in right over
 * them while they are still too small to be read. From then on they slide over the planks from where they are nailed to
 * where they are read.
 */
const TAKING_OVER = { from: 0.03, by: 0.28 } as const;
/** From when sheets with nothing to take over from fade in where they are read. */
const APPEARING = 0.84;

/** Where a sheet lies when it is read: how large it is, the point its own corner would be at if it hung straight, and its corners as it hangs. */
interface Place {
  readonly wide: number;
  readonly high: number;
  readonly origin: Spot;
  readonly corners: Corners;
}

/**
 * Carries sheets laid out on the page between a board seen in a scene behind them and the places they are read in, so
 * that the player sees the same sheets all the way.
 */
export class SheetFlight {
  private readonly view: HTMLElement;
  private readonly sheets: readonly HTMLElement[];
  private flying = false;
  private kept: readonly Place[] | null = null;

  /** `view`: what the sheets are laid out in, as large as the picture of the scene and right over it. */
  constructor(view: HTMLElement, sheets: readonly HTMLElement[]) {
    this.view = view;
    this.sheets = sheets;
  }

  /** From now on the sheets leave from where they lie at this moment, however the page is drawn again or scrolled. */
  keepPlaces(): void {
    this.land();
    this.kept = this.measure();
  }

  /** As `LaidBoard.follow`. */
  follow(nailed: readonly SheetSight[], way: number): boolean {
    if (way >= 1) {
      this.land();
      // Until the page says they are read, its style hides them: they stay seen meanwhile.
      for (const sheet of this.sheets) sheet.style.opacity = "1";
      return true;
    }
    this.land();
    const places = this.places();
    const seen = shareOf(way, TAKING_OVER.from, TAKING_OVER.by);
    const away = eased(shareOf(way, TAKING_OVER.by, 1));
    this.flying = true;
    this.sheets.forEach((sheet, index) => {
      const { now, close } = nailed[index] ?? { now: null };
      const place = places[index];
      sheet.style.opacity = String(now ? seen : shareOf(way, APPEARING, 1));
      if (!now || !place) return;
      const { wide, high, origin, corners } = place;
      const at = between(now, onBoard(corners, { now, close }), away);
      sheet.style.transformOrigin = "0 0";
      sheet.style.transform = cssMatrix(wide, high, cornersOf(at, ({ x, y }) => ({ x: x - origin.x, y: y - origin.y })));
    });
    return seen === 1;
  }

  /** Lets the sheets lie where the page has them. */
  private land(): void {
    if (!this.flying) return;
    this.flying = false;
    for (const { style } of this.sheets) for (const name of ["opacity", "transform", "transform-origin"]) style.removeProperty(name);
  }

  private places(): readonly Place[] {
    const now = this.measure();
    // The page may have moved under sheets that keep their places.
    return this.kept?.map((place, index) => ({ ...place, origin: now[index]?.origin ?? place.origin })) ?? now;
  }

  private measure(): readonly Place[] {
    const view = this.view.getBoundingClientRect();
    return this.sheets.map((sheet) => {
      const box = sheet.getBoundingClientRect();
      const { width, height, transform } = getComputedStyle(sheet);
      return placeOf({ x: box.left + box.width / 2 - view.left, y: box.top + box.height / 2 - view.top }, Number.parseFloat(width) || 0, Number.parseFloat(height) || 0, transform);
    });
  }
}

/** The place of a sheet so large, turned and shifted about its middle by a transform of the page's, whose middle is seen here. */
function placeOf(middle: Spot, wide: number, high: number, transform: string): Place {
  const [a = 1, b = 0, c = 0, d = 1, right = 0, down = 0] = /^matrix\((.+)\)$/.exec(transform)?.[1]?.split(",").map(Number) ?? [];
  const corner = (x: number, y: number): Spot => ({ x: middle.x + a * x * wide + c * y * high, y: middle.y + b * x * wide + d * y * high });
  return {
    wide,
    high,
    origin: { x: middle.x - right - wide / 2, y: middle.y - down - high / 2 },
    corners: [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)],
  };
}

/** Where a place among those the sheets are read in is seen now, as if it were a place on the board, which a sheet nailed to it shows the lie of. */
function onBoard(at: Corners, { now, close }: SheetSight & { readonly now: Corners }): Corners {
  const [there, here] = [sightOfSquare(close), sightOfSquare(now)];
  return cornersOf(at, (corner) => seenAt(here, pointSeenAt(there, corner)));
}

function cornersOf(corners: Corners, change: (corner: Spot, index: number) => Spot): Corners {
  const [a, b, c, d] = corners;
  return [change(a, 0), change(b, 1), change(c, 2), change(d, 3)];
}

function between(from: Corners, to: Corners, away: number): Corners {
  return cornersOf(from, ({ x, y }, index) => ({ x: x + ((to[index]?.x ?? x) - x) * away, y: y + ((to[index]?.y ?? y) - y) * away }));
}

/** The matrix, as CSS writes it, that shows an element so large with its corners here, counted from its own top left corner. */
function cssMatrix(wide: number, high: number, corners: Corners): string {
  const [a, b, c, d, e, f, g, h, i] = sightOfSquare(corners);
  return `matrix3d(${[a / wide, d / wide, 0, g / wide, b / high, e / high, 0, h / high, 0, 0, 1, 0, c, f, 0, i].join()})`;
}
