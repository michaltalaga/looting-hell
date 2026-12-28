/** Whether the player has asked their browser for things on pages to move as little as can be. */
export const prefersStillness = (view: Window): boolean => view.matchMedia("(prefers-reduced-motion: reduce)").matches;
