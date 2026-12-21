// Plain drawings the camp shows for what isn't painted yet, so it works before its art is made.

/** A stand-in building is as tall as this share of its width. */
const STAND_IN_HEIGHT = 0.9;
const PERCENT = 100;

/** A plain house in the camp's own colours, for a building not painted yet, with a banner per level. */
export function standInBuilding(level: number): SVGSVGElement {
  const height = Math.round(PERCENT * STAND_IN_HEIGHT);
  const banners = Array.from({ length: level }, (_, index) => `<path d="M${30 + index * 14} 14 v14 l5 -3 l5 3 v-14 z" class="banner" />`).join("");
  return svgOf(
    `0 0 ${PERCENT} ${height}`,
    `<path class="wall" d="M12 ${height - 4} V44 H88 V${height - 4} Z" /><path class="roof" d="M4 48 L50 10 L96 48 Z" /><path class="door" d="M42 ${height - 4} V62 Q50 54 58 62 V${height - 4} Z" />${banners}`,
  );
}

/** An empty plot: bare ground pegged out, waiting for its building. */
export function emptyPlot(): SVGSVGElement {
  return svgOf(
    "0 0 100 40",
    `<ellipse class="plot" cx="50" cy="26" rx="46" ry="12" /><path class="peg" d="M8 26 v-10 M92 26 v-10 M50 14 v-10 M50 38 v-8" /><path class="hammer" d="M44 14 l12 -8 M50 10 l6 8" />`,
  );
}

/** Where a building may stand on the camp's ground: a faint ring, as much deeper than wide as a plot (`PLOT_DEPTH`), its middle the picture's. */
export function plotRing(): SVGSVGElement {
  return svgOf("0 0 100 40", `<ellipse class="plot-ring" cx="50" cy="20" rx="48" ry="18" />`);
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgOf(viewBox: string, inner: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", viewBox);
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "stand-in");
  svg.innerHTML = inner;
  return svg;
}
