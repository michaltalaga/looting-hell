import type { BattlePicture, FighterShown } from "../../../application/view/battle/battlePicture";
import { isStanding } from "../../../application/view/battle/battlePicture";
import type { AimShown, PointedAt } from "../../../application/view/battle/battleToShow";
import type { Point } from "../../../domain/battle/point";
import { pointsMeter } from "../../ui/parts/pointsMeter";
import { woundMeter } from "../../ui/parts/woundMeter";
import type { PieceOf } from "../../ui/piece";
import { line } from "../../ui/pieces";
import type { FighterTags } from "../battleViewport";
import type { PlacedSign } from "../boardSigns";
import { SIDE_LIGHTS } from "../footLight";
import type { StoreysInView } from "../storeysInView";
import { storeyArrow } from "./storeyPicker";

/** Who has a tag over their head just now, and what it says. */
export interface BattleTags extends FighterTags {
  readonly fighters: readonly FighterShown[];
}

/** The tags of whoever the player has picked, points at or could strike, with the action points of whoever acts, and short ones of those on another floor of a house, to be found by. */
export function battleTags({ fighters, lookedAt, active, turn }: BattlePicture, { aims, fighter: pointed, spends, refused }: PointedAt, storeys: StoreysInView): BattleTags {
  const aimAt = (fighter: FighterShown) => aims.find((aim) => aim.fighterId === fighter.id);
  const isMeant = (fighter: FighterShown) => lookedAt.has(fighter.id) || fighter.id === pointed?.id || aimAt(fighter) !== undefined;
  const turnOf = ({ id }: FighterShown) => (turn?.fighterId === id ? turn : null);
  const whyNot = ({ id }: FighterShown) => (id === pointed?.id ? refused : null);
  const floorsUp = ({ at }: FighterShown) => storeys.floorsUp(at);
  return {
    fighters: fighters.filter((fighter) => isMeant(fighter) || (isStanding(fighter) && floorsUp(fighter) !== 0)),
    shown: (fighter) => `${fighter.name} ${isMeant(fighter) ? `${fighter.woundsLeft}/${fighter.wounds}` : ""} ${aimAt(fighter)?.chance ?? ""} ${aimAt(fighter)?.cost ?? ""} ${whyNot(fighter) ?? ""} ${turnOf(fighter) ? `${turnOf(fighter)?.left}/${turnOf(fighter)?.whole}-${spends}` : ""} ${floorsUp(fighter)}`,
    label: (fighter) => {
      const aim = aimAt(fighter);
      const arrow = arrowTo(fighter.at, storeys);
      const [left, refusal] = [turnOf(fighter), whyNot(fighter)];
      if (!isMeant(fighter)) return [...arrow, fighter.name];
      return [...arrow, `${fighter.name} `, woundMeter(fighter.woundsLeft, fighter.wounds), ...(aim ? oddsOf(aim) : []), refusal !== null && line({ name: "tag-refused", marks: { testid: "why-not" } }, refusal), left && pointsMeter(left, spends)];
    },
    active: ({ id, side }) => (active.has(id) ? SIDE_LIGHTS[side] : null),
  };
}

/** The chance to hit somebody, and what it costs to try. */
const oddsOf = ({ chance, cost, details }: AimShown): readonly PieceOf<"part">[] => [
  line({ name: "tag-odds", marks: { testid: "hit-chance" }, tip: details }, chance),
  ...(cost === null ? [] : [line({ name: "tag-cost", marks: { testid: "blow-cost" }, tip: details }, cost)]),
];

/**
 * What is said over spots of the board, with an arrow where that is on another floor: over where the player's fighters are
 * to go next its name, which points there from afar; over anything else to be taken only what it is worth, and its name once
 * the player points at it, as a room may be full of such things; and over where a click would send the one acting, what the way costs and whether they could still attack from there.
 */
export function battleSigns({ signs }: BattlePicture, { findId, fighter, highlights: { way } }: PointedAt, storeys: StoreysInView): readonly PlacedSign[] {
  const costs: readonly PlacedSign[] = way && !fighter ? [{ id: "way-cost", at: way.to, kind: "cost-sign", pointsThere: false, shown: `${way.cost} ${way.leaves}`, label: () => [way.cost, way.leaves !== null && line({ name: "way-leaves", marks: { testid: "way-leaves" } }, way.leaves)] }] : [];
  const named = signs.map(({ id, at, name, worth }) => {
    const words = worth === undefined ? name : `${findId === id ? `${name} ` : ""}${worth}`;
    return { id, at, kind: worth === undefined ? "goal-sign" : "find-sign", pointsThere: worth === undefined, shown: `${words} ${storeys.floorsUp(at)}`, label: () => [...arrowTo(at, storeys), words] };
  });
  return [...costs, ...named];
}

/** Which way another floor lies, as an arrow; nothing for what is on the floor in view. */
function arrowTo(at: Point, storeys: StoreysInView): readonly PieceOf<"part">[] {
  const floors = storeys.floorsUp(at);
  return floors === 0 ? [] : [storeyArrow(floors > 0)];
}
