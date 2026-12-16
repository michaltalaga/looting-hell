import "./bench.css";

/** What the bench shows about the blast and its cost. */
export interface BenchReadings {
  readonly standing: number;
  readonly flyingRagdolls: number;
  readonly flyingPieces: number;
  readonly lying: number;
  readonly bodies: number;
  /** Milliseconds, averaged over the last second, and the worst of that second. */
  readonly physicsMs: number;
  readonly physicsPeakMs: number;
  readonly poseMs: number;
  readonly frameMs: number;
}

/** What the bench's buttons do. */
export interface BenchActions {
  bomb(): void;
  carpetBomb(): void;
  copyNumbers(): void;
}

/**
 * Each tally's sigil, drawn as a shape on a 16-unit square: the game's fonts have no such symbols,
 * and a system font's differ from machine to machine.
 */
const SIGILS = {
  standing: "M8 1.5a2.2 2.2 0 1 1 0 4.4a2.2 2.2 0 1 1 0-4.4Z M5 15 L6 7 H10 L11 15 Z",
  thrown: "M9.5 1 L4 9 H8 L6 15 L12.5 6.5 H8.5 L11 1 Z",
  pieces: "M8 0.5 L9.4 5.6 L14.5 3.5 L10.6 7.4 L15.5 8 L10.6 8.8 L13.5 13.5 L9.2 10.5 L8 15.5 L6.8 10.5 L2.5 13.5 L5.4 8.8 L0.5 8 L5.4 7.4 L1.5 3.5 L6.6 5.6 Z",
  fallen: "M7 1 H9 V5 H13 V7 H9 V15 H7 V7 H3 V5 H7 Z",
};
const SVG = "http://www.w3.org/2000/svg";

const TALLIES: readonly { readonly key: keyof BenchReadings; readonly label: string; readonly sigil: string }[] = [
  { key: "standing", label: "Standing", sigil: SIGILS.standing },
  { key: "flyingRagdolls", label: "Thrown", sigil: SIGILS.thrown },
  { key: "flyingPieces", label: "Pieces", sigil: SIGILS.pieces },
  { key: "lying", label: "Fallen", sigil: SIGILS.fallen },
];

const GAUGES: readonly { readonly key: keyof BenchReadings; readonly label: string; readonly unit: string; readonly decimals: number }[] = [
  { key: "physicsMs", label: "Physics", unit: "ms", decimals: 2 },
  { key: "physicsPeakMs", label: "Physics, worst", unit: "ms", decimals: 2 },
  { key: "poseMs", label: "Poses", unit: "ms", decimals: 2 },
  { key: "frameMs", label: "Frame", unit: "ms", decimals: 1 },
  { key: "bodies", label: "Bodies moving", unit: "", decimals: 0 },
];

/** The bench's panel over the 3D view: tallies of the fallen, the cost of the physics, and the bombs. */
export class BenchHud {
  private readonly values = new Map<keyof BenchReadings, HTMLElement>();

  constructor(root: HTMLElement, actions: BenchActions) {
    const doc = root.ownerDocument;
    const panel = element(doc, "aside", "bench-hud");
    panel.append(element(doc, "h1", "fell", "Blast test"), element(doc, "p", "bench-hint", "Click the ground to drop a bomb there."));
    const tallies = element(doc, "div", "bench-tallies");
    for (const tally of TALLIES) {
      const card = element(doc, "div", "bench-tally");
      const value = element(doc, "span", "bench-tally-value num", "0");
      value.dataset["reading"] = tally.key;
      this.values.set(tally.key, value);
      card.append(sigil(doc, tally.sigil), value, element(doc, "span", "bench-tally-label fell", tally.label));
      tallies.append(card);
    }
    const gauges = element(doc, "dl", "bench-gauges");
    for (const gauge of GAUGES) {
      const value = element(doc, "dd", "num", "0");
      value.dataset["reading"] = gauge.key;
      this.values.set(gauge.key, value);
      gauges.append(element(doc, "dt", "", gauge.label), value);
    }
    const buttons = element(doc, "div", "bench-actions");
    buttons.append(button(doc, "Drop a bomb", () => actions.bomb()), button(doc, "Five bombs", () => actions.carpetBomb()), button(doc, "Copy numbers", () => actions.copyNumbers()));
    panel.append(tallies, gauges, buttons);
    root.append(panel);
  }

  show(readings: BenchReadings): void {
    for (const tally of TALLIES) this.values.get(tally.key)!.textContent = String(readings[tally.key]);
    for (const gauge of GAUGES) this.values.get(gauge.key)!.textContent = `${readings[gauge.key].toFixed(gauge.decimals)}${gauge.unit ? ` ${gauge.unit}` : ""}`;
  }
}

/** The readings as one line of text, to paste into a message. */
export function readingsText(readings: BenchReadings): string {
  const tallies = TALLIES.map((tally) => `${tally.label.toLowerCase()} ${readings[tally.key]}`);
  const gauges = GAUGES.map((gauge) => `${gauge.label.toLowerCase()} ${readings[gauge.key].toFixed(gauge.decimals)}${gauge.unit}`);
  return [...tallies, ...gauges].join(", ");
}

function element(doc: Document, tag: string, className: string, text?: string): HTMLElement {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sigil(doc: Document, shape: string): SVGElement {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("class", "bench-sigil");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  const path = doc.createElementNS(SVG, "path");
  path.setAttribute("d", shape);
  svg.append(path);
  return svg;
}

function button(doc: Document, label: string, onClick: () => void): HTMLElement {
  const node = element(doc, "button", "bench-button fell", label);
  node.addEventListener("click", onClick);
  return node;
}
