import { el, icon } from "../dom/elements";

const CROWN_ICON = ["M4 18h16", "M4 15L3 7l5 4 4-6 4 6 5-4-1 8z"];
const CROWN_SIZE = 26;

/** Who leads the band from now on, its leader being dead. */
export function successionBanner(succession: string): HTMLElement {
  return el("p", { className: "succession heading", attrs: { "data-testid": "succession" } }, icon(CROWN_ICON, CROWN_SIZE), succession);
}
