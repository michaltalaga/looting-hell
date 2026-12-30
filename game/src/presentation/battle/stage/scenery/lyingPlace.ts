import type { ThingShown } from "../../../../application/view/battle/battlePicture";
import type { PieceShown } from "../../../../application/view/battle/boardPicture";
import { spotOf } from "../../../../domain/battle/footprint";
import { atHeight } from "../../../../domain/battle/point";
import type { PropLook } from "../../../../domain/model/scenery";

/** They are turned with their front to the near side of the board, where the band comes from. */
const TO_THE_BAND = 180;
const ON_ITS_GROUND = { right: 0, front: 0, height: 0 };

/** Where a thing that lies about is seen, and which way it is turned: on the spot it is taken up from, or on what it rests on, turned as that is. */
export function lyingPlace({ at, on }: ThingShown, props: readonly PropLook[]): Pick<PieceShown, "at" | "turn"> {
  if (!on) return { at, turn: TO_THE_BAND };
  const { right, front, height } = props.find(({ id }) => id === on.propId)?.rest ?? ON_ITS_GROUND;
  // Seen from its front, a model's right is toward -x.
  return { at: atHeight(spotOf(on, -right, front), height), turn: on.turn };
}
