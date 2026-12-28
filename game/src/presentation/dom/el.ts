import { setTip } from "./tooltip/tip";

export type Child = Node | string | null | undefined | false;

export interface ElementOptions {
  readonly className?: string;
  /** Never a `title`, which the browser shows on a sheet of its own: `tip`. */
  readonly attrs?: Readonly<Record<string, string>>;
  /** What it says to whoever points at it (`Tooltip`). */
  readonly tip?: string | undefined;
  readonly onClick?: (event: MouseEvent) => void;
  readonly onChange?: () => void;
}

/** Creates an element with a class, attributes, words for whoever points at it, a click or change handler and children. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, options: ElementOptions = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options.className) element.className = options.className;
  for (const [name, value] of Object.entries(options.attrs ?? {})) element.setAttribute(name, value);
  if (options.onClick) (element as HTMLElement).addEventListener("click", options.onClick);
  if (options.onChange) element.addEventListener("change", options.onChange);
  for (const child of children) if (child) element.append(child);
  if (options.tip) setTip(element, options.tip);
  return element;
}
