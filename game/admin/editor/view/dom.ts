import { setTip } from "../../../src/presentation/dom/tooltip/tip.ts";

type Child = Node | string | null | undefined | false;

export interface Props {
  readonly className?: string;
  /** Never a `title`, which the browser shows on a sheet of its own: `tip`. */
  readonly attrs?: Readonly<Record<string, string>>;
  /** What it says to whoever points at it. */
  readonly tip?: string;
  readonly on?: Readonly<Partial<Record<keyof HTMLElementEventMap, (event: Event) => void>>>;
}

/** An element with a class, attributes, words for whoever points at it, event handlers and children. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.className) element.className = props.className;
  for (const [name, value] of Object.entries(props.attrs ?? {})) element.setAttribute(name, value);
  for (const [type, handler] of Object.entries(props.on ?? {})) element.addEventListener(type, handler);
  for (const child of children) if (child) element.append(child);
  if (props.tip) setTip(element, props.tip);
  return element;
}

export function button(label: string, onClick: () => void, props: Props = {}): HTMLButtonElement {
  return h("button", { ...props, attrs: { type: "button", ...props.attrs }, on: { ...props.on, click: onClick } }, label);
}
