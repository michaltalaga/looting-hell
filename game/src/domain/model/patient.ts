/** What stands for the name of the fighter who lies in hell in the texts that are about them. */
export const PATIENT = "{patient}";

/** A text with this fighter's name in it. */
export const named = (text: string, name: string): string => text.replaceAll(PATIENT, name);
