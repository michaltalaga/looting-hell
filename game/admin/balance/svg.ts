const SVG = "http://www.w3.org/2000/svg";

/** An element of a drawing, with its attributes and what is in it. */
export function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Readonly<Record<string, string | number>> = {}, ...children: (Node | string)[]): SVGElementTagNameMap[K] {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

const STEPS = [1, 2, 2.5, 5, 10];

/** Round numbers from 0 up to at least so much, about so many of them, to mark an axis with. */
export function roundMarks(most: number, about: number): readonly number[] {
  const rough = Math.max(1, most) / about;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = size * (STEPS.find((each) => each * size >= rough) ?? 10);
  return Array.from({ length: Math.ceil(Math.max(1, most) / step) + 1 }, (_, at) => at * step);
}
