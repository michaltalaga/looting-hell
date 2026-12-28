// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { elementOf } from "../../../../src/presentation/dom/ui/pageSurface";
import { ways } from "../../../../src/presentation/ui/parts/ways";
import { button } from "../../../../src/presentation/ui/pieces";

describe("the buttons at the foot of a screen", () => {
  const named = (name: string) => button("other", { key: name, press: () => undefined }, name);
  const inCorner = (foot: HTMLElement, corner: string) => [...foot.querySelectorAll(`${corner} > button`)].map(({ textContent }) => textContent);

  it("stand in their corners in the order given, the way back first and the way on last", () => {
    const foot = elementOf(ways({ left: [named("Back"), named("Numbers")], right: [named("Quick battle"), named("Go")] }));
    expect(inCorner(foot, ".ways-left")).toEqual(["Back", "Numbers"]);
    expect(inCorner(foot, ".ways-right")).toEqual(["Quick battle", "Go"]);
  });

  it("leave a corner empty where a screen has nothing for it, so the others stay in theirs", () => {
    const foot = elementOf(ways({ left: [], right: [named("Go")] }));
    expect(foot.children).toHaveLength(2);
    expect(foot.lastElementChild?.textContent).toBe("Go");
  });
});
