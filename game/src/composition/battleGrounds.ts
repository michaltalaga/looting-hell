import type { MovementId } from "../application/options/movementChoice";
import type { Theme } from "../domain/model/theme";
import type { TilesOf } from "../presentation/battle/babylon/boardGround";
import { HexGround } from "../rules/battle/hexGround";
import { HEX_SIZE } from "../rules/battle/hexLattice";
import { HexSpace } from "../rules/battle/hexSpace";
import type { BattleFields } from "./battlefieldProviders";
import { battlefieldOf, hexBattlefieldOf, hexesOver } from "./battlefieldProviders";

/** What battles are fought on for each way to get about, as what stands there is made to fit it. */
export const FIELDS_FOR: Readonly<Record<MovementId, (theme: Pick<Theme, "id" | "battlefield">) => BattleFields>> = { free: battlefieldOf, hexes: hexBattlefieldOf };

/** The small pieces ground is drawn in where no cells are to be noticed, so that patches of mud or stone look as they happen to be, not cut out in hexes as large as a step. */
export const smallTiles: TilesOf = ({ width, depth }) => new HexSpace({ width, depth, obstacles: [] }, new HexGround({ width, depth }, HEX_SIZE / 3));
/** The pieces that the ground is drawn in for each. */
export const TILES_FOR: Readonly<Record<MovementId, TilesOf>> = { free: smallTiles, hexes: hexesOver };
