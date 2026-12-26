const SVG_NS = "http://www.w3.org/2000/svg";

/** A decorative drawing from SVG path data, which says nothing to a screen reader. */
export function svgDrawing(width: number, height: number, paths: readonly string[], attrs: Readonly<Record<string, string>> = {}): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  for (const [name, value] of Object.entries({ viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true", ...attrs })) svg.setAttribute(name, value);
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}
