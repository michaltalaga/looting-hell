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

const TALLIES: readonly { readonly key: keyof BenchReadings; readonly label: string; readonly sigil: string }[] = [
  { key: "standing", label: "Standing", sigil: "♟" },
  { key: "flyingRagdolls", label: "Thrown", sigil: "↯" },
  { key: "flyingPieces", label: "Pieces", sigil: "✶" },
  { key: "lying", label: "Fallen", sigil: "✝" },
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
      card.append(element(doc, "span", "bench-sigil", tally.sigil), value, element(doc, "span", "bench-tally-label fell", tally.label));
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

function button(doc: Document, label: string, onClick: () => void): HTMLElement {
  const node = element(doc, "button", "bench-button fell", label);
  node.addEventListener("click", onClick);
  return node;
}
