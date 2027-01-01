import type { BattlePicture, FighterShown } from "../../../application/view/battle/battlePicture";
import { isStanding } from "../../../application/view/battle/battlePicture";
import type { AimShown, PointedAt } from "../../../application/view/battle/battleToShow";
import type { TacticalIntent } from "../../../application/view/battle/tacticalIntent";
import type { Point } from "../../../domain/battle/point";
import { pointsMeter } from "../../ui/parts/pointsMeter";
import { leftBar, woundMeter } from "../../ui/parts/woundMeter";
import type { PieceOf } from "../../ui/piece";
import { line } from "../../ui/pieces";
import type { FighterTags } from "../battleViewport";
import type { PlacedSign } from "../boardSigns";
import { SIDE_LIGHTS } from "../footLight";
import type { StoreysInView } from "../storeysInView";
import { ailments, askingsOver } from "./overTheHead";
import { storeyArrow } from "./storeyPicker";

/** Who has a tag over their head just now, and what it says. */
export interface BattleTags extends FighterTags {
  readonly fighters: readonly FighterShown[];
}

/**
 * The tags of whoever the player has picked, points at or could strike, with the action points of whoever acts and what they can be
 * told to do; and short ones of those on another floor of a house, to be found by, and of whoever has something wrong with them.
 */
export function battleTags({ fighters, lookedAt, active, turn, asks }: BattlePicture, { aims, fighter: pointed, spends, refused }: PointedAt, { inView: storeys, emit }: TagsBy): BattleTags {
  const aimAt = (fighter: FighterShown) => aims.find((aim) => aim.fighterId === fighter.id);
  const isMeant = (fighter: FighterShown) => lookedAt.has(fighter.id) || fighter.id === pointed?.id || aimAt(fighter) !== undefined;
  const turnOf = ({ id }: FighterShown) => (turn?.fighterId === id ? turn : null);
  const whyNot = ({ id }: FighterShown) => (id === pointed?.id ? refused : null);
  const alsoHit = ({ id }: FighterShown) => (id === pointed?.id ? (aims.find((aim) => aim.fighterId === id)?.also ?? null) : null);
  const floorsUp = ({ at }: FighterShown) => storeys.floorsUp(at);
  const isElsewhere = (fighter: FighterShown) => isStanding(fighter) && floorsUp(fighter) !== 0;
  const ailsOf = (fighter: FighterShown) => fighter.ails.filter(({ isPlain }) => isPlain || isMeant(fighter));
  const asksOf = ({ id }: FighterShown) => asks.filter(({ fighterId }) => fighterId === id);
  return {
    fighters: fighters.filter((fighter) => isMeant(fighter) || isElsewhere(fighter) || ailsOf(fighter).length > 0),
    shown: (fighter) => `${fighter.name} ${isMeant(fighter) ? `${fighter.woundsLeft}/${fighter.wounds}` : ""} ${aimAt(fighter)?.chance ?? ""} ${aimAt(fighter)?.cost ?? ""} ${whyNot(fighter) ?? ""} ${alsoHit(fighter) ?? ""} ${turnOf(fighter) ? `${turnOf(fighter)?.left}/${turnOf(fighter)?.whole}-${spends}` : ""} ${floorsUp(fighter)} ${ailsOf(fighter).map(({ name }) => name).join()} ${asksOf(fighter).map(({ label, cost, enabled, isAsked }) => `${label}${cost}${enabled}${isAsked}`).join()}`,
    label: (fighter) => {
      const aim = aimAt(fighter);
      const arrow = arrowTo(fighter.at, storeys);
      const [left, refusal, also] = [turnOf(fighter), whyNot(fighter), alsoHit(fighter)];
      const ails = ailments(ailsOf(fighter));
      if (!isMeant(fighter)) return [...arrow, isElsewhere(fighter) && fighter.name, ails];
      return [...arrow, line({ name: "tag-name" }, `${fighter.name} `), woundMeter(fighter.woundsLeft, fighter.wounds), ...(aim ? oddsOf(aim) : []), refusal !== null && line({ name: "tag-refused", marks: { testid: "why-not" } }, refusal), also !== null && line({ name: "tag-also", marks: { testid: "also-hit" } }, also), left && pointsMeter(left, spends), ails, askingsOver(asksOf(fighter), emit)];
    },
    active: ({ id, side }) => (active.has(id) ? SIDE_LIGHTS[side] : null),
    isPointedAt: ({ id }) => id === pointed?.id,
  };
}

/** Which floors are in view, and who hears what the player asks for on a tag. */
interface TagsBy {
  readonly inView: StoreysInView;
  readonly emit: (intent: TacticalIntent) => void;
}

/** The chance to hit somebody, and what it costs to try. */
const oddsOf = ({ chance, cost, details }: AimShown): readonly PieceOf<"part">[] => [
  line({ name: "tag-odds", marks: { testid: "hit-chance" }, tip: details }, chance),
  ...(cost === null ? [] : [line({ name: "tag-cost", marks: { testid: "blow-cost" }, tip: details }, cost)]),
];

/**
 * What is said over spots of the board, with an arrow where that is on another floor: over where the player's fighters are
 * to go next its name, which points there from afar, and for what is to be broken down how much of it still holds; over anything else to be taken only what it is worth, and its name once
 * the player points at it, as a room may be full of such things; and over where a click would send the one acting, what the way costs and whether they could still attack from there.
 */
export function battleSigns({ signs }: BattlePicture, { findId, fighter, highlights: { way } }: PointedAt, storeys: StoreysInView): readonly PlacedSign[] {
  const costs: readonly PlacedSign[] = way && !fighter ? [{ id: "way-cost", at: way.to, kind: "cost-sign", pointsThere: false, shown: `${way.cost} ${way.leaves}`, label: () => [way.cost, way.leaves !== null && line({ name: "way-leaves", marks: { testid: "way-leaves" } }, way.leaves)] }] : [];
  const named = signs.map(({ id, at, name, worth, left }) => {
    const words = worth === undefined ? name : `${findId === id ? `${name} ` : ""}${worth}`;
    return { id, at, kind: worth === undefined ? "goal-sign" : "find-sign", pointsThere: worth === undefined, shown: `${words} ${left ?? ""} ${storeys.floorsUp(at)}`, label: () => [...arrowTo(at, storeys), words, left !== undefined && leftBar(left)] };
  });
  return [...costs, ...named];
}

/** Which way another floor lies, as an arrow; nothing for what is on the floor in view. */
function arrowTo(at: Point, storeys: StoreysInView): readonly PieceOf<"part">[] {
  const floors = storeys.floorsUp(at);
  return floors === 0 ? [] : [storeyArrow(floors > 0)];
}
