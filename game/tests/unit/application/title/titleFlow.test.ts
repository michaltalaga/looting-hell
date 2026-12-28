import { describe, expect, it } from "vitest";
import type { TitleFlowState } from "../../../../src/application/title/titleFlow";
import { ARRIVAL, stepTitle } from "../../../../src/application/title/titleFlow";
import type { TitleInput } from "../../../../src/application/view/titleView";

const ENTRIES = 3;
const MENU: TitleFlowState = { ...ARRIVAL, stage: "menu" };
const step = (state: TitleFlowState, input: TitleInput) => stepTitle(state, input, ENTRIES);

describe("title flow", () => {
  it("opens the menu by itself when the opening ends, and at once when a press skips it", () => {
    expect(step(ARRIVAL, { type: "introDone" })).toEqual({ state: MENU, cues: [{ type: "opened", index: 0 }] });
    expect(step(ARRIVAL, { type: "press" })).toEqual({ state: MENU, cues: [{ type: "skipped" }, { type: "opened", index: 0 }] });
  });

  it("ignores the menu's inputs while the opening plays", () => {
    const menuInputs: TitleInput[] = [{ type: "move", by: 1 }, { type: "choose" }, { type: "point", index: 1 }, { type: "turn", by: 1 }];
    for (const input of menuInputs) expect(step(ARRIVAL, input)).toEqual({ state: ARRIVAL, cues: [] });
  });

  it("opens the menu on the entry the player was on, after an opening that follows a change of screen", () => {
    expect(step({ ...ARRIVAL, selected: 2 }, { type: "introDone" })).toEqual({ state: { ...MENU, selected: 2 }, cues: [{ type: "opened", index: 2 }] });
  });

  it("moves through the menu and wraps at both ends", () => {
    expect(step(MENU, { type: "move", by: -1 })).toEqual({ state: { ...MENU, selected: 2 }, cues: [{ type: "moved", index: 2 }] });
    expect(step({ ...MENU, selected: 2 }, { type: "move", by: 1 }).state.selected).toBe(0);
  });

  it("moves to an entry pointed at, but not to the one already picked or to none", () => {
    expect(step(MENU, { type: "point", index: 1 })).toEqual({ state: { ...MENU, selected: 1 }, cues: [{ type: "moved", index: 1 }] });
    for (const index of [0, -1, ENTRIES]) expect(step(MENU, { type: "point", index })).toEqual({ state: MENU, cues: [] });
  });

  it("chooses the picked entry, or the one clicked", () => {
    expect(step({ ...MENU, selected: 1 }, { type: "choose" }).cues).toEqual([{ type: "chosen", index: 1 }]);
    expect(step(MENU, { type: "choose", index: 2 })).toEqual({ state: { ...MENU, selected: 2 }, cues: [{ type: "chosen", index: 2 }] });
  });

  it("turns the picked entry's setting without moving", () => {
    expect(step({ ...MENU, selected: 2 }, { type: "turn", by: -1 })).toEqual({ state: { ...MENU, selected: 2 }, cues: [{ type: "turned", index: 2, by: -1 }] });
  });

  it("ignores a press or the opening's end while the menu is open", () => {
    expect(step(MENU, { type: "press" })).toEqual({ state: MENU, cues: [] });
    expect(step(MENU, { type: "introDone" })).toEqual({ state: MENU, cues: [] });
  });
});
