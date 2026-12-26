import { el } from "./elements";
import gold from "./gold.webp";
import goldPixel2 from "./gold-pixel-2.webp";
import goldPixel3 from "./gold-pixel-3.webp";
import goldPixel4 from "./gold-pixel-4.webp";
import options from "./options.webp";
import optionsPixel2 from "./options-pixel-2.webp";
import optionsPixel3 from "./options-pixel-3.webp";
import optionsPixel4 from "./options-pixel-4.webp";
import "./paintedIcons.css";

/** Where an icon's pictures are: painted for ordinary 3D, and in pixel art for each of the looks in it, by the look's id. */
type IconPictures = ReadonlyMap<string, string>;

const PAINTED = "3d";
const pictures = (painted: string, pixel2: string, pixel3: string, pixel4: string): IconPictures => new Map([[PAINTED, painted], ["pixel-2", pixel2], ["pixel-3", pixel3], ["pixel-4", pixel4]]);
const GOLD = pictures(gold, goldPixel2, goldPixel3, goldPixel4);
const OPTIONS = pictures(options, optionsPixel2, optionsPixel3, optionsPixel4);

/** A small picture that stands for something, drawn in the game's look, which the styles go by (`paintedIcons.css`). `name` says what it is where nothing beside it does. */
function paintedIcon(className: string, inLooks: IconPictures, name = ""): HTMLElement {
  const icon = el("span", { className: `painted-icon ${className}`, attrs: name ? { role: "img", "aria-label": name } : { "aria-hidden": "true" } });
  for (const [look, picture] of inLooks) icon.style.setProperty(`--in-${look}`, `url("${picture}")`);
  return icon;
}

/** The sign of gold, a small stack of coins, beside every sum of it. */
export const goldIcon = (size: "large" | "small", name?: string): HTMLElement => paintedIcon(`gold-icon ${size}`, GOLD, name);

/** Where the sign of gold in this look is, for what is drawn on a canvas. */
export const goldPicture = (look: string): string => GOLD.get(look) ?? gold;

/** The options: an iron wheel of an old tower clock. */
export const optionsIcon = (): HTMLElement => paintedIcon("options-icon", OPTIONS);
