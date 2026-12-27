import { fileURLToPath } from "node:url";

/**
 * How far a pixel's colour may differ before it counts. The Chromiums of a cloud session and of CI draw the edges of
 * letters and shapes a little differently: at Playwright's own 0.2 a page dense with text differs by about 3,000 pixels,
 * at 0.6 by a handful, while a moved heading or a narrower column still differs by thousands (measured 2026-12-16).
 */
export const LOOSE_EDGES = { threshold: 0.6 };

/** Compares a screenshot by its layout only: the style sheets given, named from this folder, hide what is looked at in other ways or differs from machine to machine. */
export const layoutOnly = (...styles: string[]) => ({ ...LOOSE_EDGES, stylePath: styles.map((file) => fileURLToPath(new URL(file, import.meta.url))) });
