import { BundledUiKits } from "../presentation/dom/bundledUiKits";
import { orKitOf, UiKitDresser } from "../presentation/dom/uiKit";
import { KIT_OF_BATTLE_TITLES, UI_KIT_NOTES, UI_KIT_PICTURES } from "../themes/lootingHell/uiKits";

/** Dresses the battle in this element in the UI kit of the player's warband, or, where that has none or no warband is given, in the one that goes with the titles over a battle. */
export function dressBattle(screen: HTMLElement, warband: string = KIT_OF_BATTLE_TITLES): void {
  const kits = orKitOf(KIT_OF_BATTLE_TITLES, new BundledUiKits(UI_KIT_NOTES, UI_KIT_PICTURES));
  void new UiKitDresser(screen, kits).wear(warband);
}
