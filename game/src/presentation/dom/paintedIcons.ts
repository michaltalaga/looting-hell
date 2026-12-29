import { el } from "./el";
import gold from "./gold.webp";
import goldFromAfar from "./gold-from-afar.webp";
import goldInPixels from "./gold-pixel-2.webp";
import options from "./options.webp";
import optionsInPixels from "./options-pixel-2.webp";
import "./paintedIcons.css";

/** An icon's pictures, as a style names them: the one painted for ordinary 3D, and the one in pixel art. */
interface IconPictures {
  readonly painted: string;
  readonly inPixels: string;
}

const pictures = (painted: string, inPixels: string): IconPictures => ({ painted: `url("${painted}")`, inPixels: `url("${inPixels}")` });
const GOLD = pictures(gold, goldInPixels);
const OPTIONS = pictures(options, optionsInPixels);

/** A small picture that stands for something, drawn in the game's look, which the styles go by (`paintedIcons.css`). `name` says what it is where nothing beside it does. */
function paintedIcon(className: string, { painted, inPixels }: IconPictures, name = ""): HTMLElement {
  const icon = el("span", { className: `painted-icon ${className}`, attrs: name ? { role: "img", "aria-label": name } : { "aria-hidden": "true" } });
  icon.style.setProperty("--painted", painted);
  icon.style.setProperty("--in-pixels", inPixels);
  return icon;
}

/** The sign of gold, a small stack of coins, beside every sum of it. */
export const goldIcon = (size: "large" | "small", name?: string): HTMLElement => paintedIcon(`gold-icon ${size}`, GOLD, name);

/** Where the sign of gold is, for what is drawn on a canvas: painted, and, for pixel art, of few points, to be seen from across the camp. */
export const GOLD_PICTURES = { painted: gold, fromAfar: goldFromAfar } as const;

/** The options: an iron wheel of an old tower clock. */
export const optionsIcon = (): HTMLElement => paintedIcon("options-icon", OPTIONS);

/** The sign the warband has for something, such as one of a fighter's numbers, by its id; its UI kit holds the pictures (`uiKit.ts`), and without them nothing shows. */
export const signIcon = (id: string, name?: string): HTMLElement => paintedIcon("sign-icon", { painted: `var(--sign-${id}-normal)`, inPixels: `var(--sign-${id}-pixel)` }, name);
