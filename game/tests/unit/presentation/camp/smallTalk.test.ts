// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SmallTalk } from "../../../../src/presentation/camp/smallTalk";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";

const SMITH = { id: "smith", sayings: ["one", "two", "three"] };
const PRIEST = { id: "priest", sayings: ["amen"] };

describe("small talk with a villager", () => {
  /** The villagers' card, shown anew as they go on. */
  function talking(): { talk: SmallTalk; words: (villager?: typeof SMITH) => string | undefined; goOn: () => void } {
    const card = document.createElement("div");
    const surface = new PageSurface(card);
    let shown = SMITH;
    const draw = () => surface.show(...talk.pieces(shown));
    const talk = new SmallTalk(draw);
    const words = (villager = shown) => {
      shown = villager;
      draw();
      return card.querySelector(".saying")?.textContent;
    };
    return { talk, words, goOn: () => card.querySelector("button")?.click() };
  }

  it("goes on one thing after another, and then from the start", () => {
    const { talk, words, goOn } = talking();
    talk.comeUpTo("smith");
    const heard = [words()];
    for (let more = 0; more < 3; more += 1) {
      goOn();
      heard.push(words());
    }
    expect(heard).toEqual(["one", "two", "three", "one"]);
  });

  it("says the same while the card is only drawn anew, and something new to whoever comes back", () => {
    const { talk, words } = talking();
    talk.comeUpTo("smith");
    expect(words()).toBe("one");
    expect(words()).toBe("one");
    talk.comeUpTo("priest");
    expect(words(PRIEST)).toBe("amen");
    talk.comeUpTo("smith");
    expect(words(SMITH)).toBe("two");
  });
});
