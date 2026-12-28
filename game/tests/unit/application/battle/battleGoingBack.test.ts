import { describe, expect, it } from "vitest";
import type { TacticalIntent } from "../../../../src/application/battle/tactics/tacticalIntent";
import type { PastMomentModel } from "../../../../src/application/view/viewModel";
import { begin, nextOf, openedBattle, playOn, settle } from "../../support/playedBattle";

type Moment = PastMomentModel<TacticalIntent>;

/** A battle whose player may go back, begun, and what the way back offers. */
function fought(turns: number) {
  const opened = openedBattle({ goesBack: true });
  const { battle, view } = opened;
  const history = () => view.last.history ?? expect.fail("No way back is offered");
  const act = (moment: Moment | null | undefined) => battle.handle(moment?.actions[0]?.intent ?? expect.fail("It isn't offered"));
  begin(battle);
  for (let turn = 0; turn < turns; turn += 1) {
    settle(battle);
    battle.handle({ type: "chooseFighter", fighterId: nextOf(battle) });
    battle.handle({ type: "endActivation" });
  }
  settle(battle);
  return { ...opened, history, act };
}

const labels = (moments: readonly Moment[] | undefined) => moments?.map(({ label }) => label);

describe("the way back in a battle", () => {
  it("isn't there unless the player may go back, whatever they ask", () => {
    const { battle, view } = openedBattle();
    expect(view.last.history).toBeNull();
    begin(battle);
    settle(battle);
    battle.handle({ type: "goBack", to: 1 });
    expect(battle.state.phase).toBe("fighting");
    battle.handle({ type: "retreat" });
    expect(view.last.banner?.goBack ?? null).toBeNull();
  });

  it("offers nothing as the band comes in, then the way back to that moment", () => {
    const { battle, view } = openedBattle({ goesBack: true });
    expect(view.last.history).toMatchObject({ undo: null, rounds: [], beginning: null });
    const entrance = battle.state.battle.fighters.map(({ at }) => at);
    begin(battle);
    const { beginning } = view.last.history ?? expect.fail("No way back is offered");
    battle.handle(beginning?.actions[0]?.intent ?? expect.fail("It isn't offered"));
    expect(battle.state).toMatchObject({ phase: "walking", round: 0 });
    expect(battle.state.battle.fighters.map(({ at }) => at)).toEqual(entrance);
    begin(battle);
    expect(battle.state.phase).toBe("fighting");
  });

  it("offers the moment before each order, wherever everybody had come by then", () => {
    const { battle, view } = openedBattle({ goesBack: true });
    const own = () => battle.state.battle.fighters.filter(({ sideId }) => sideId === battle.sideId);
    const { z } = own()[0]?.at ?? expect.fail("Nobody came in");
    battle.handle({ type: "pointAtCell", at: { x: 10, z: z + 6 } });
    battle.frame(1);
    const midway = own().map(({ at }) => at);
    battle.handle({ type: "pointAtCell", at: { x: 14, z: z + 3 } });
    battle.frame(1);
    const orders = view.last.history?.rounds[0]?.moments ?? [];
    expect(orders).toHaveLength(1);
    battle.handle(orders[0]?.actions[0]?.intent ?? expect.fail("It isn't offered"));
    expect(own().map(({ at }) => at)).toEqual(midway);
    expect(own().every(({ route }) => route.length === 0)).toBe(true);
  });

  it("lists the player's turns, the latest first, each by who acted in it, and takes them back to one", () => {
    const { battle, history, act } = fought(3);
    const mine = battle.state.battle.fighters.filter(({ sideId }) => sideId === battle.sideId);
    const spent = () => battle.state.spent.flatMap((id) => mine.filter((fighter) => fighter.id === id)).map(({ name }) => name);
    const [first = "", second = "", third = ""] = spent();
    expect(labels(history().rounds[0]?.moments)).toEqual([third, second, first].map((name) => expect.stringContaining(name)));
    act(history().rounds[0]?.moments[1]);
    expect(spent()).toEqual([first]);
    expect(battle.state.sideToAct).toBe(battle.sideId);
  });

  it("offers the moment left by going back, until something else is done", () => {
    const { battle, history, act } = fought(2);
    const spent = battle.state.spent;
    act(history().rounds[0]?.moments[0]);
    expect(battle.state.spent.length).toBeLessThan(spent.length);
    act(history().undo);
    expect(battle.state.spent).toEqual(spent);
    battle.handle({ type: "chooseFighter", fighterId: nextOf(battle) });
    expect(history().undo).toBeNull();
  });

  it("counts a turn once, by the fighter who acted, where another was chosen first", () => {
    const { battle, history } = fought(0);
    const [one, other] = battle.state.battle.fighters.filter((fighter) => fighter.sideId === battle.sideId);
    battle.handle({ type: "chooseFighter", fighterId: one?.id ?? "" });
    battle.handle({ type: "chooseFighter", fighterId: other?.id ?? "" });
    expect(labels(history().rounds[0]?.moments)).toEqual([expect.stringContaining(other?.name ?? "nobody")]);
  });

  it("counts no turn for somebody chosen and let go again", () => {
    const { battle, history } = fought(1);
    const before = history().rounds;
    battle.handle({ type: "chooseFighter", fighterId: nextOf(battle) });
    expect(history().rounds).not.toEqual(before);
    battle.handle({ type: "letGo" });
    expect(history().rounds).toEqual(before);
  });

  it("groups the turns by round, the latest round first", () => {
    const { battle, history } = fought(0);
    playOn(battle, () => battle.state.round < 3);
    settle(battle);
    const rounds = history().rounds.map(({ label }) => label);
    expect(rounds).toEqual([...rounds].sort().reverse());
    expect(rounds.length).toBeGreaterThanOrEqual(2);
  });

  it("takes back a retreat, and the end of a battle fought out, until the player has left the field", () => {
    const { battle, view, reports } = fought(1);
    battle.handle({ type: "retreat" });
    expect(battle.state.phase).toBe("over");
    battle.handle(view.last.banner?.goBack?.intent ?? expect.fail("The end can't be taken back"));
    expect(battle.state).toMatchObject({ phase: "fighting", retreated: null });
    expect(view.last.banner).toBeNull();

    playOn(battle);
    expect(battle.state.phase).toBe("over");
    const fell = battle.state.battle.fighters.filter(({ woundsLeft }) => woundsLeft === 0).length;
    battle.handle(view.last.banner?.goBack?.intent ?? expect.fail("The end can't be taken back"));
    expect(battle.state.phase).toBe("fighting");
    expect(battle.state.battle.fighters.filter(({ woundsLeft }) => woundsLeft === 0).length).toBeLessThan(fell);

    battle.handle({ type: "retreat" });
    const { goBack } = view.last.banner ?? {};
    battle.handle({ type: "leave" });
    expect(reports).toHaveLength(1);
    battle.handle(goBack?.intent ?? expect.fail("The end can't be taken back"));
    expect(battle.state.phase).toBe("over");
  });
});
