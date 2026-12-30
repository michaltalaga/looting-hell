import type { Speech } from "../../speech/speech";
import type { Eulogize } from "../onFoot/home/burials";
import type { HasDrollery } from "../onFoot/home/whatGoesWrong";
import type { EulogyWords } from "../road/eulogy";
import { eulogyOver } from "../road/eulogy";
import type { CampFigures } from "./campFigures";

/** The priest has the same words over every grave, by its id. */
export const SAME_EULOGY = "same-eulogy";

/** What saying the same over all of the dead needs of the camp. */
interface Needs {
  /** What there is to say; none: nothing. */
  readonly words: EulogyWords | undefined;
  readonly figures: Pick<CampFigures, "of">;
  readonly hasDrollery: HasDrollery;
  readonly speech: Pick<Speech, "say">;
}

/** Has the priest say of whoever is buried that they were the best of the band, for as long as there is that drollery. */
export const sameForAll = ({ words, figures, hasDrollery, speech }: Needs): Eulogize => (priest, dead, before) => {
  if (words && hasDrollery(SAME_EULOGY)) speech.say([{ by: priest, words: eulogyOver(words, figures.of(dead)?.sex ?? null, before) }]);
};
