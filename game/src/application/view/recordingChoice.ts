import type { NamedChoice } from "./offeredOptions";

export const NOT_RECORDED: NamedChoice = { id: "off", name: "Off" };
export const RECORDED: NamedChoice = { id: "on", name: "On" };

/** Whether how the player plays may be recorded: not until they say so. */
export const RECORDING_CHOICES: readonly NamedChoice[] = [NOT_RECORDED, RECORDED];
