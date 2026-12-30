import type { LookChoice, NamedChoice, OfferedOptions, OneOf } from "../../application/view/offeredOptions";
import { soundPanel } from "../sound/soundPanel";
import { lookCard } from "../ui/parts/lookCard";
import { optionSwitch } from "../ui/parts/optionSwitch";
import type { PieceOf } from "../ui/piece";
import { box, group, line, live } from "../ui/pieces";
import "./lookPanel.css";
import "./optionsPanel.css";

const LOOK = "Look of the game";

/** All of the game's options, wherever they are opened. Each shows what was changed elsewhere too. How the game looks is one of them only while there is more than one way. */
export const optionsPanel = ({ look, movement, pace, cursorSize, sound }: OfferedOptions): PieceOf<"part"> => box({ name: "options-panel" }, look && look.offered.length > 1 ? looks(look) : null, movement && oneOfAFew("Movement in battle", movement), oneOfAFew("Movement speed in battle", pace), oneOfAFew("Cursor size", cursorSize), soundPanel(sound));

/** The choice of how the whole game is drawn: a card for each look, with a picture in it. */
const looks = (option: OneOf<LookChoice>): PieceOf<"live"> =>
  live(option.listen.bind(option), () =>
    group(
      { name: "look-panel", label: LOOK },
      line({ unread: true }, LOOK),
      box({ name: "look-panel-cards" }, ...option.offered.map((each) => lookCard(each, each.id === option.chosen.id, (id) => option.choose(id)))),
    ), LOOK);

/** An option that is one of a few with names, such as how fast fighters move in battle: its heading, and the few side by side. */
const oneOfAFew = (heading: string, option: OneOf<NamedChoice>): PieceOf<"live"> => live(option.listen.bind(option), () => box({ name: "choice-panel" }, line({}, heading), optionSwitch(heading, option.offered, option.chosen.id, (id) => option.choose(id))), heading);
