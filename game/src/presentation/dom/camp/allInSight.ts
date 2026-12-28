/** What keeps a grid of cards laid out. */
export interface AllInSight {
  /** Lays the cards out anew, after some came or went. */
  fit(): void;
  dispose(): void;
}

/** How many columns the grid has, where its room asks for more than its style gives it (`--columns` in camp.css). */
const COLUMNS = "--columns";

/**
 * Keeps every card of a grid in sight: where the rows the style asks for don't fit the room, the cards
 * stand in more and narrower columns, only as many as it takes. Cards that would have to be narrower than
 * `leastWidth` are too many for the room: they keep their size, and the room scrolls.
 */
export function keepAllInSight(room: HTMLElement, grid: HTMLElement, leastWidth: number): AllInSight {
  const overflows = () => room.scrollHeight > room.clientHeight;
  const fit = () => {
    grid.style.removeProperty(COLUMNS);
    if (!overflows()) return;
    const { gridTemplateColumns, columnGap } = getComputedStyle(grid);
    const gap = Number.parseFloat(columnGap) || 0;
    const most = Math.min(grid.children.length, Math.floor((grid.clientWidth + gap) / (leastWidth + gap)));
    for (let columns = gridTemplateColumns.split(" ").length + 1; columns <= most; columns++) {
      grid.style.setProperty(COLUMNS, String(columns));
      if (!overflows()) return;
    }
    grid.style.removeProperty(COLUMNS);
  };
  // The room changes with the window, and the grid as its letters load.
  const sizes = "ResizeObserver" in window ? new ResizeObserver(fit) : null;
  sizes?.observe(room);
  sizes?.observe(grid);
  return { fit, dispose: () => sizes?.disconnect() };
}
