import type { LookChoice } from "../../application/view/offeredOptions";
import { choiceTray } from "../ui/parts/choiceTray";
import { lookCard } from "../ui/parts/lookCard";
import type { PieceOf } from "../ui/piece";

/** The look of what is shown, chosen from a tray of cards, each with a picture painted in its style; its button says the look now. */
export const stylePicker = (styles: readonly LookChoice[], chosen: string, choose: (id: string) => void): PieceOf<"tray"> =>
  choiceTray(
    { name: "style-picker", label: "Look", heading: "Looks", tip: "Change how the battlefield is drawn", chosen: styles.find(({ id }) => id === chosen)?.name ?? "" },
    ...styles.map((style) => ({ ...lookCard(style, style.id === chosen, (id) => id !== chosen && choose(id)), leaves: true })),
  );
