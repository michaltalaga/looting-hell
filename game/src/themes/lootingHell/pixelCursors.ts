import type { CursorInPixels } from "../../domain/model/cursorInPixels";

/** The warbands' cursors in pixel art, by the warband type's id, drawn by hand after the painted ones in their UI kits: a painted one made smaller by a program turned to mush. */
export const PIXEL_CURSORS: ReadonlyMap<string, CursorInPixels> = new Map([
  [
    // An old plank sawn to a point, and to a hand, with a nail in each.
    "mad-megs-mob",
    {
      colours: { w: "#c79c68", W: "#94683c", d: "#5b3b20", k: "#201812", n: "#b9b2a8" },
      arrow: [
        [
          "w",
          "wW",
          "wdW",
          "wdWw",
          "wdWwd",
          "wWWwdW",
          "wWdwdWW",
          "wWdwWWwW",
          "wdnkWdwWW",
          "wdkkWdwdddd",
          "wWdWdW",
          "wd..wdW",
          "d...wdWd",
          "....w.d",
        ],
        [
          "w",
          "wW",
          "wdW",
          "wdWw",
          "wWWwd",
          "wdnkdW",
          "wdkkWdW",
          "wWdWdddd",
          "wd.wdW",
          "d...wd",
        ],
      ],
      hand: [
        [
          "......ww......",
          "...ww.wW.ww...",
          "...wWkwWkwW...",
          "...wWkwWkwW.ww",
          "...wWkwWkwWkwW",
          "w..wWkwWkwWkwW",
          "ww.wWkwWkwWkwd",
          "wWkwwWwwWwwWWd",
          ".wWwwWwWwwWwWd",
          "..wWwWwwnkwWd.",
          "...wWwWwkkwWd.",
          "....wWwwWwWd..",
          ".....wWwWWd...",
          ".....dWwWWd...",
        ],
        [
          "....w....",
          "..w.w.w..",
          "..wkwkw.w",
          "..wkwkwkw",
          "w.wkwkwkW",
          "wwwWwWwWd",
          ".wWwnkwWd",
          "..wWkkWd.",
          "...wWWd..",
          "...dWWd..",
        ],
      ],
    },
  ],
]);
