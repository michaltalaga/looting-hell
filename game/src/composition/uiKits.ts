import { BundledUiKits } from "../presentation/dom/bundledUiKits";
import { onlyButtons, orKitOf, UiKitDresser, withButtonsOf } from "../presentation/dom/uiKit";
import type { UiKits } from "../presentation/dom/uiKit";
import { STAND_IN_KIT, UI_KIT_NOTES, UI_KIT_PICTURES } from "../themes/lootingHell/uiKits";

/** Every kit as it was made, with nothing standing in for what one lacks. */
export const BUNDLED_KITS: UiKits = new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES);

/** The kits a campaign's screens wear: the warband's own, its buttons another's where it has none, as a button's colour says the same in every campaign. */
export const CAMPAIGN_KITS: UiKits = withButtonsOf(STAND_IN_KIT, BUNDLED_KITS);

/** Dresses the battle in this element in the UI kit of the player's warband, or, where that has none or no warband is given, in the one that goes with the titles over a battle. */
export function dressBattle(screen: HTMLElement, warband: string = STAND_IN_KIT): void {
  void new UiKitDresser(screen, orKitOf(STAND_IN_KIT, BUNDLED_KITS)).wear(warband);
}

/** Dresses the buttons alone, on a page that is no warband's, such as the list of games. */
export function dressButtons(page: HTMLElement): void {
  void new UiKitDresser(page, onlyButtons(BUNDLED_KITS)).wear(STAND_IN_KIT);
}
