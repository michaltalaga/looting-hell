import { atOneSize } from "../../camp/atOneSize";
import type { StandingBand } from "./bandTogether";

/** The most pixels a metre of a front row takes: larger, the pictures of ordinary 3D would blur. */
const LARGEST_METRE = 320;
/** The grid they stand in the cells of. */
const GRID = ".troops";

/** Bands side by side in the columns of a grid, everybody in all of them drawn at one size, the largest there is room for. It keeps them so as the grid changes its size. */
export class SideBySide {
  private readonly least: number;
  private readonly sizes = new ResizeObserver(() => requestAnimationFrame(() => this.place()));
  private grid: HTMLElement | null = null;
  private bands: readonly StandingBand[] = [];

  /** @param least The least pixels a column is wide, for what is told under a band. */
  constructor(least: number) {
    this.least = least;
  }

  /** Places these bands, each already in a cell of the grid on the page, in the order they stand there. */
  show(bands: readonly StandingBand[]): void {
    const grid = bands[0]?.element.closest<HTMLElement>(GRID) ?? null;
    this.sizes.disconnect();
    this.grid = grid;
    this.bands = bands;
    if (!grid) return;
    this.place();
    for (const element of [grid, ...bands.map((band) => band.element)]) this.sizes.observe(element);
  }

  /**
   * Always from even columns on, so that how large everybody is depends on the window alone, not on how they stood before. In their new columns the
   * words under a band may come out on more lines and leave it less room, so it is placed once more for that, but never for more room than it had:
   * placed for more, larger bands made narrower columns, those longer words and these smaller bands, in turn and for good.
   */
  private place(): void {
    if (!this.grid || this.grid.clientWidth === 0) return;
    this.grid.style.gridTemplateColumns = `repeat(auto-fit, minmax(${this.least}px, 1fr))`;
    const between = Number.parseFloat(getComputedStyle(this.grid).columnGap) || 0;
    for (let [before, high] = [Number.POSITIVE_INFINITY, this.room()]; high > 0 && high < before; [before, high] = [high, this.room()]) {
      const { metre, columns, portraits } = atOneSize(this.bands.map((band) => band.portraits), { wide: this.grid.clientWidth, high, between, least: this.least }, LARGEST_METRE);
      this.grid.style.gridTemplateColumns = columns.map((column) => `${column}px`).join(" ");
      this.bands.forEach((band, index) => {
        const portrait = portraits[index];
        if (portrait) band.stand(portrait, metre);
      });
    }
  }

  /** How high the place of the band with the least room is now. */
  private room(): number {
    return Math.min(...this.bands.map(({ element }) => element.clientHeight));
  }
}
