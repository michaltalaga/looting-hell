import type { HaulModel, LootLineModel } from "../../../application/view/haulModel";
import { ClientTag } from "./clientTag";
import type { Find, Haul, LootPart, Payment } from "./loot";
import { PriceTag } from "./priceTag";

/** What a battle brought as the camp shows it: every thing that was carried out by itself, with its price or what is built with it, and what the client pays with, by kind. Pay with nobody there who pays it isn't seen: it is in the coffer already. */
export function haulOf({ loot, client, currency }: HaulModel): Haul {
  const pays = loot.filter(({ isPay, isTakenHome }) => isPay && !isTakenHome);
  return {
    finds: loot.filter(({ isPay }) => !isPay).flatMap((line) => findsOf(line, currency)),
    client: client && {
      villagerId: client.villagerId,
      tag: new ClientTag(client),
      isServed: client.isServed,
      takes: client.takes,
      pays: pays.map((line): Payment => ({ ...partOf(line, 1), pieces: line.pieces })),
    },
  };
}

/** Each piece of a kind of loot; coin that was carried out is one, whatever it came in. */
function findsOf(line: LootLineModel, currency: string): readonly Find[] {
  const pieces = line.isCoin ? 1 : line.pieces;
  return Array.from({ length: pieces }, () => {
    const part = partOf(line, 1 / pieces);
    return { ...part, by: line.by, inArms: line.inBothArms, price: new PriceTag(`${Math.round(part.funds)} ${currency}`), takenTo: line.takenTo };
  });
}

const partOf = ({ lootId, funds, isCoin, inBothArms }: LootLineModel, share: number): LootPart => ({ lootId, share, funds: funds * share, isCoin: isCoin && !inBothArms });
