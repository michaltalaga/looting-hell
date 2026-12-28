import type { About } from "../../ui/piece";
import { setTip } from "../tooltip/tip";

type Attributes = Readonly<Record<string, string | undefined>>;

/** What a piece says of itself, put on the element it is drawn as. Others may mark that element too, so only what this said is taken back once it holds no more. */
export class Marked {
  private readonly element: HTMLElement;
  private classes: readonly string[] = [];
  private attributes: ReadonlyMap<string, string> = new Map();
  private hasTip = false;
  /** What the look of the element goes by. */
  private variables: readonly string[] = [];

  constructor(element: HTMLElement) {
    this.element = element;
  }

  /** `classes` and `attributes`: those of its kind, besides what is said of any piece. */
  say({ name, label, tip, unread, isBusy, isTold, marks, amounts, colours, printedOn }: About, { classes = "", ...attributes }: Attributes & { readonly classes?: string } = {}): void {
    this.name(`${classes} ${name ?? ""}`.split(" ").filter(Boolean));
    this.describe({ ...attributes, "aria-label": label, "aria-hidden": unread ? "true" : undefined, "aria-busy": isBusy === undefined ? undefined : String(isBusy), "aria-live": isTold ? "polite" : undefined, ...Object.fromEntries(Object.entries(marks ?? {}).map(([mark, value]) => [`data-${mark}`, value])) });
    this.tell(tip);
    this.dress({ ...amounts, ...colours, ...(printedOn !== undefined && { "printed-on": `url("${printedOn}")` }) });
  }

  private name(classes: readonly string[]): void {
    this.element.classList.remove(...this.classes.filter((one) => !classes.includes(one)));
    this.element.classList.add(...classes);
    this.classes = classes;
  }

  private describe(attributes: Attributes): void {
    const now = new Map(Object.entries(attributes).flatMap(([name, value]) => (value === undefined ? [] : [[name, value] as const])));
    for (const name of this.attributes.keys()) if (!now.has(name)) this.element.removeAttribute(name);
    for (const [name, value] of now) if (this.attributes.get(name) !== value) this.element.setAttribute(name, value);
    this.attributes = now;
  }

  private tell(tip: string | undefined): void {
    if (tip !== undefined || this.hasTip) setTip(this.element, tip ?? null);
    this.hasTip = tip !== undefined;
  }

  private dress(variables: Readonly<Record<string, number | string>>): void {
    for (const name of this.variables) if (!(name in variables)) this.element.style.removeProperty(`--${name}`);
    for (const [name, value] of Object.entries(variables)) this.element.style.setProperty(`--${name}`, String(value));
    this.variables = Object.keys(variables);
  }
}
