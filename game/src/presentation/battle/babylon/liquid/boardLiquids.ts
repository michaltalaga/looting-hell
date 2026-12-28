import type { SceneryPiece } from "../../../../domain/battle/board";
import type { Point } from "../../../../domain/battle/point";
import type { PropDefinition } from "../../../../domain/model/battlefield";
import type { LiquidForm, LiquidKind } from "../../../../domain/model/scenery";
import type { CellLattice } from "../cellLattice";
import { fillVessel } from "./fullVessels";
import type { LiquidPiece } from "./groundBodies";
import { poolOf, streamsOf } from "./groundBodies";
import { WET_BANK } from "./liquidBody";
import { LiquidSheet } from "./liquidSheet";

/** What streams are made up of. */
const STREAMS: readonly LiquidForm[] = ["stream", "spring"];

/** The surface of every liquid in this scenery, one sheet for each kind: rivers and pools on the ground given, and what fills a cauldron or a barrel. */
export function boardLiquids(pieces: readonly SceneryPiece[], props: readonly PropDefinition[], ground: CellLattice): ReadonlyMap<LiquidKind, LiquidSheet> {
  const sheets = new Map<LiquidKind, LiquidSheet>();
  const sheetOf = (kind: LiquidKind) => {
    const sheet = sheets.get(kind) ?? new LiquidSheet();
    sheets.set(kind, sheet);
    return sheet;
  };
  const of = (...forms: readonly LiquidForm[]) => liquidPieces(pieces, props, forms);
  for (const body of [...streamsOf(of(...STREAMS)), ...of("pool").map(poolOf)]) sheetOf(body.kind).lay(body, ground);
  for (const vessel of of("bowl", "trough")) fillVessel(sheetOf(vessel.liquid.kind), vessel);
  return sheets;
}

/** Whether a stream of this scenery runs over a spot, or wets it as a bank. */
export function streamsOver(pieces: readonly SceneryPiece[], props: readonly PropDefinition[]): (at: Point) => boolean {
  const streams = streamsOf(liquidPieces(pieces, props, STREAMS));
  return (at) => streams.some((stream) => stream.lieAt(at).shore > -WET_BANK);
}

/** The pieces of scenery with liquids that lie in one of these ways, one for each such liquid. */
function liquidPieces(pieces: readonly SceneryPiece[], props: readonly PropDefinition[], forms: readonly LiquidForm[]): LiquidPiece[] {
  return pieces.flatMap((piece): LiquidPiece[] => {
    const prop = props.find(({ id }) => id === piece.propId);
    return prop ? (prop.liquids ?? []).filter(({ form }) => forms.includes(form)).map((liquid) => ({ piece, prop, liquid })) : [];
  });
}
