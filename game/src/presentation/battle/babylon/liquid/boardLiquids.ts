import type { SceneryPiece } from "../../../../domain/battle/board";
import type { LiquidKind, PropDefinition } from "../../../../domain/model/battlefield";
import type { CellLattice } from "../cellLattice";
import { fillVessel } from "./fullVessels";
import type { LiquidPiece } from "./groundBodies";
import { poolOf, streamsOf } from "./groundBodies";
import { LiquidSheet } from "./liquidSheet";

/** The surface of every liquid in this scenery, one sheet for each kind: rivers and pools on the ground given, and what fills a cauldron or a barrel. */
export function boardLiquids(pieces: readonly SceneryPiece[], props: readonly PropDefinition[], ground: CellLattice): ReadonlyMap<LiquidKind, LiquidSheet> {
  const sheets = new Map<LiquidKind, LiquidSheet>();
  const sheetOf = (kind: LiquidKind) => {
    const sheet = sheets.get(kind) ?? new LiquidSheet();
    sheets.set(kind, sheet);
    return sheet;
  };
  const found = pieces.flatMap((piece): LiquidPiece[] => {
    const prop = props.find(({ id }) => id === piece.propId);
    return prop ? (prop.liquids ?? []).map((liquid) => ({ piece, prop, liquid })) : [];
  });
  const of = (...forms: readonly string[]) => found.filter(({ liquid }) => forms.includes(liquid.form));
  for (const body of [...streamsOf(of("stream")), ...of("pool").map(poolOf)]) sheetOf(body.kind).lay(body, ground);
  for (const vessel of of("bowl", "trough")) fillVessel(sheetOf(vessel.liquid.kind), vessel);
  return sheets;
}
