import type { NamedChoice } from "../../../application/view/offeredOptions";
import type { PieceOf } from "../piece";
import { group, pressable } from "../pieces";
import "./optionSwitch.css";

/** A few options side by side in one frame, the one had now lit; a click changes to another. */
export function optionSwitch(label: string, options: readonly NamedChoice[], chosen: string, choose: (id: string) => void): PieceOf<"part"> {
  return group({ name: "option-switch", label }, ...options.map(({ id, name }) => pressable({ key: `option:${id}`, marks: { option: id }, isOn: id === chosen, press: () => choose(id) }, name)));
}
