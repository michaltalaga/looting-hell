import type { LookChoice, NamedChoice, OfferedOptions, OneOf } from "../../application/view/offeredOptions";
import { soundPanel } from "../sound/soundPanel";
import { lookCard } from "../ui/parts/lookCard";
import { optionSwitch } from "../ui/parts/optionSwitch";
import type { PieceOf } from "../ui/piece";
import { box, group, line, live } from "../ui/pieces";
import "./lookPanel.css";
import "./optionsPanel.css";

const LOOK = "Look of the game";
const WHAT_IS_RECORDED = "Shows us the game's screen and what you click in it, so that we see where the game falls short.";

/** All of the game's options, wherever they are opened. Each shows what was changed elsewhere too. How the game looks is one of them only while there is more than one way. */
export const optionsPanel = ({ look, movement, pace, cursorSize, recording, sound }: OfferedOptions): PieceOf<"part"> => box({ name: "options-panel" }, look && look.offered.length > 1 ? looks(look) : null, movement && oneOfAFew("Movement in battle", movement), oneOfAFew("Movement speed in battle", pace), oneOfAFew("Cursor size", cursorSize), recording && oneOfAFew("Record my play", recording, WHAT_IS_RECORDED), soundPanel(sound));

/** The choice of how the whole game is drawn: a card for each look, with a picture in it. */
const looks = (option: OneOf<LookChoice>): PieceOf<"live"> =>
  live(option.listen.bind(option), () =>
    group(
      { name: "look-panel", label: LOOK },
      line({ unread: true }, LOOK),
      box({ name: "look-panel-cards" }, ...option.offered.map((each) => lookCard(each, each.id === option.chosen.id, (id) => option.choose(id)))),
    ), LOOK);

/** An option that is one of a few with names, such as how fast fighters move in battle: its heading, which may tell more to whoever points at it, and the few side by side. */
const oneOfAFew = (heading: string, option: OneOf<NamedChoice>, tip?: string): PieceOf<"live"> => live(option.listen.bind(option), () => box({ name: "choice-panel" }, line({ tip }, heading), optionSwitch(heading, option.offered, option.chosen.id, (id) => option.choose(id))), heading);
