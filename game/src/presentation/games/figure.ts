import type { FigureModel } from "../../application/games/gamesView";

const SVG_NS = "http://www.w3.org/2000/svg";
/** The outline every painted figure has, the camp's darkest ground. */
const OUTLINE = "#120e0b";
const HAT = "#2b2018";

type Shape = readonly [tag: string, attributes: Readonly<Record<string, string>>];

/** A fighter as a small painted figure in their look's colours; the name and role are its label. */
export function figureSvg(figure: FigureModel, height: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 40 90");
  svg.setAttribute("height", String(height));
  svg.setAttribute("width", String((height * 40) / 90));
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `${figure.name}, ${figure.role}`);
  svg.setAttribute("class", figure.leader ? "figure figure-leader" : "figure");
  const title = document.createElementNS(SVG_NS, "title");
  title.textContent = `${figure.name}, ${figure.role}`;
  svg.append(title);
  for (const [tag, attributes] of shapes(figure)) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries({ stroke: OUTLINE, "stroke-width": "1.2", "stroke-linejoin": "round", ...attributes })) shape.setAttribute(name, value);
    svg.append(shape);
  }
  return svg;
}

/** Back to front: shadow, legs, feet, arms, body, armour, hands, head, hat. */
function shapes(figure: FigureModel): Shape[] {
  return [
    ["ellipse", { cx: "20", cy: "86", rx: "13", ry: "3", fill: "#000", "fill-opacity": "0.35", stroke: "none" }],
    ...legs(figure),
    ["rect", { x: "11", y: "78", width: "8", height: "6", rx: "2", fill: figure.feet }],
    ["rect", { x: "21", y: "78", width: "8", height: "6", rx: "2", fill: figure.feet }],
    ["rect", { x: "5", y: "30", width: "6", height: "20", rx: "3", fill: figure.upper }],
    ["rect", { x: "29", y: "30", width: "6", height: "20", rx: "3", fill: figure.upper }],
    ["path", { d: "M11 28 L29 28 L30 54 L10 54 Z", fill: figure.upper }],
    ...(figure.armour ? [["path", { d: "M12 30 L28 30 L27 45 Q20 50 13 45 Z", fill: figure.armour }] as const] : []),
    ["circle", { cx: "8", cy: "52", r: "3", fill: figure.skin }],
    ["circle", { cx: "32", cy: "52", r: "3", fill: figure.skin }],
    ["circle", { cx: "20", cy: "19", r: "8", fill: figure.skin }],
    ...(figure.hat ? [["path", { d: "M9 15 Q20 9 31 15 L27 15 Q26 5 20 5 Q14 5 13 15 Z", fill: HAT }] as const] : []),
  ];
}

function legs(figure: FigureModel): Shape[] {
  if (figure.skirt) return [["path", { d: "M11 52 L29 52 L33 79 L7 79 Z", fill: figure.lower }]];
  return [
    ["rect", { x: "12", y: "52", width: "7", height: "27", fill: figure.lower }],
    ["rect", { x: "21", y: "52", width: "7", height: "27", fill: figure.lower }],
  ];
}
