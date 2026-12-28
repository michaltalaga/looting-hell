/** A spot in the window, in page pixels. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Where something is in the window. */
export interface Box extends Size {
  readonly left: number;
  readonly top: number;
}

/** Between a sheet and what it tells of. Under it there is more, as the mouse's cursor hangs down from where it points. */
const ROOM_OVER = 8;
const ROOM_UNDER = 14;
/** What a sheet leaves free of the window's edge. */
const MARGIN = 8;
/** Something larger than this both ways, such as a 3D view, is told of where the mouse is: its edges may be far from there. */
const LARGE = 240;

/** Whether this is so large that it is told of where the mouse is. */
export const isLarge = ({ width, height }: Size): boolean => Math.min(width, height) > LARGE;

/** What a sheet stands beside: all of what it tells of, or for something large, where the mouse is on it. */
export const besideWhat = (told: Box, mouse: Spot | null): Box => (mouse && isLarge(told) ? { left: mouse.x, top: mouse.y, width: 0, height: 0 } : told);

/** The corner a sheet of this size goes to: over the middle of what it tells of, under it where there is no room over it, and always whole in the window. */
export function tipPlace(beside: Box, { width, height }: Size, view: Size): Spot {
  const over = beside.top - ROOM_OVER - height;
  const y = over >= MARGIN ? over : beside.top + beside.height + ROOM_UNDER;
  const x = beside.left + (beside.width - width) / 2;
  return { x: Math.round(within(x, view.width - width)), y: Math.round(within(y, view.height - height)) };
}

/** The nearest to this that keeps the margin at both ends. */
const within = (start: number, room: number): number => Math.max(MARGIN, Math.min(start, room - MARGIN));
