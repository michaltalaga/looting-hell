import type { AftermathScreenModel, LootLineModel } from "../../application/view/viewModel";
import type { Piece } from "../ui/piece";
import type { Find, Haul, LootPart, Payment } from "./afterBattleView";
import type { ClientTag } from "./clientTag";
import { PriceTag } from "./priceTag";

/** What a battle brought as the view shows it: every thing that was carried out by itself, with its price, and what the mission was paid with, by kind. */
export function haulOf({ loot, client, total: { currency } }: Pick<AftermathScreenModel, "loot" | "client" | "total">, sum: Piece, tag: ClientTag | null): Haul {
  const kinds = loot.map((line, spoil) => ({ line, spoil })).filter(({ line }) => !line.isTakenHome);
  // Without whoever pays, what they would have paid with is found lying there, with nobody to say who brought it.
  const isPaid = ({ isPay }: LootLineModel) => isPay && client !== null;
  return {
    finds: kinds.filter(({ line }) => !isPaid(line)).flatMap(({ line, spoil }) => findsOf(line, spoil, currency)),
    pay: kinds.filter(({ line }) => isPaid(line)).map(({ line, spoil }): Payment => ({ ...partOf(line, spoil, 1), pieces: line.pieces })),
    client: client && tag && { villagerId: client.villagerId, tag: tag.piece, isServed: client.isServed, takes: client.takes },
    sum,
  };
}

/** Each piece of a kind of loot; coin that was carried out is one, whatever it came in. */
function findsOf(line: LootLineModel, spoil: number, currency: string): readonly Find[] {
  const pieces = line.isCoin ? 1 : line.pieces;
  return Array.from({ length: pieces }, () => {
    const part = partOf(line, spoil, 1 / pieces);
    return { ...part, by: line.by, inArms: line.inBothArms, price: new PriceTag(`${Math.round(part.funds)} ${currency}`) };
  });
}

const partOf = ({ lootId, funds, isCoin, inBothArms }: LootLineModel, spoil: number, share: number): LootPart => ({ lootId, spoil, share, funds: funds * share, isCoin: isCoin && !inBothArms });
