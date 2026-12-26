import { WRENCH_ICON, el, icon } from "./elements";
import { Tray } from "./tray";
import "./adminTools.css";

// What only an admin is given, such as the way back to an earlier turn. It is known by the wrench and its dashed frame wherever it
// stands, and it is laid over the screen, never in its layout: with it or without, the game stands as a player sees it.

const MARK_SIZE = 15;

/** The mark of everything only an admin is given. */
export const adminMark = (): SVGSVGElement => icon(WRENCH_ICON, MARK_SIZE);

/** Marks something as an admin's: a button, or a few choices side by side. It stands in `adminTools`. */
export function forAdmin<E extends HTMLElement>(element: E): E {
  element.classList.add("admin-tool");
  element.prepend(adminMark());
  return element;
}

/** Where an admin's tools stand on a screen: laid over it, so they never take a part of its layout. Where over it is said by the class. */
export const adminTools = (className: string, ...tools: readonly (HTMLElement | null)[]): HTMLElement => el("div", { className: `admin-tools ${className}` }, ...tools);

/** A tray only an admin is given. */
export const adminTray = (name: string): Tray => new Tray(name, "admin-tool");
