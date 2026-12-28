import { describe, expect, it } from "vitest";
import type { BattleState } from "../../../../src/domain/battle/battleState";
import type { Find } from "../../../../src/domain/battle/plunder";
import type { BoardLook } from "../../../../src/presentation/battle/boardLook";
import type { FighterFigure } from "../../../../src/presentation/battle/fighterFigure";
import { BattleFigures } from "../../../../src/presentation/battle/tactics/battleFigures";
import type { PeopleOfBattle } from "../../../../src/presentation/battle/tactics/battleFigures";
import { boardOf, fighterOf } from "../../support/battleFixtures";

const FIGURE: FighterFigure = { body: "body.glb", show: [], colours: {}, held: [], armsFullMoves: "arms-full.glb" } as unknown as FighterFigure;
const look = { figureOf: () => FIGURE, propModel: (propId: string) => `${propId}.glb` } as unknown as BoardLook;
const [own, comrade, enemy] = [fighterOf("own", "south"), fighterOf("comrade", "south"), fighterOf("enemy", "north")];

const find = (id: string, bulk: Find["bulk"], carrierId: string | null): Find => ({ id, lootId: id, amount: 1, name: id, propId: id, bulk, worth: 5, at: { x: 1, z: 1 }, carrierId, isKnown: true });

/** Everybody as they are drawn while these things are about, or on somebody. */
function drawn(finds: readonly Find[], pack: string | null = "backpack") {
  const state = { board: boardOf(), sides: [{ id: "south", name: "South", warbandTypeId: "mob" }, { id: "north", name: "North", warbandTypeId: "mob" }], fighters: [own, comrade, enemy], plunder: { sideId: "south", wayOut: [], finds } } as unknown as BattleState;
  const battle = { state: { battle: state }, shown: state, kindOf: () => null } as unknown as PeopleOfBattle["battle"];
  const figures = new BattleFigures({ battle, parts: [], ...(pack && { pack }) }, look);
  const carries = (figure: FighterFigure | null) => figure?.held.map(({ model, fitted }) => [model, fitted]);
  return { of: (fighter: typeof own) => carries(figures.of(fighter)), all: figures.all.map(carries) };
}

describe("what is seen of what somebody in a battle carries", () => {
  it("is a pack on their back once they have something small, however much is in it, and none on anybody else", () => {
    const { of } = drawn([find("cup", "pocket", "own"), find("candlestick", "pocket", "own"), find("bowl", "pocket", null)]);
    expect(of(own)).toEqual([["backpack.glb", "worn"]]);
    expect([of(comrade), of(enemy)]).toEqual([[], []]);
  });

  it("is something large in both arms as well as the pack", () => {
    const { of } = drawn([find("cup", "pocket", "own"), find("painting", "hands", "own"), find("altar", "hands", "comrade")]);
    expect(of(own)).toEqual(expect.arrayContaining([["backpack.glb", "worn"], ["painting.glb", "hugged"]]));
    expect(of(comrade)).toEqual([["altar.glb", "hugged"]]);
  });

  it("is known before anybody has taken a thing, so that its models are at hand: a pack only where there is something small", () => {
    expect(drawn([find("cup", "pocket", null)]).all).toContainEqual([["backpack.glb", "worn"]]);
    expect(drawn([find("painting", "hands", null)]).all).not.toContainEqual([["backpack.glb", "worn"]]);
  });

  it("is nothing for small things where the theme has no pack", () => {
    expect(drawn([find("cup", "pocket", "own")], null).of(own)).toEqual([]);
  });
});
