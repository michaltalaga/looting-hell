// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SmallTalk } from "../../../../src/presentation/camp/smallTalk";

const SMITH = { id: "smith", sayings: ["one", "two", "three"] };
const PRIEST = { id: "priest", sayings: ["amen"] };

describe("small talk with a villager", () => {
  const card = (talk: SmallTalk, villager = SMITH) => {
    const [words, foot] = talk.render(villager);
    return { words: () => words?.textContent, goOn: () => foot?.querySelector("button")?.click() };
  };

  it("goes on one thing after another, and then from the start", () => {
    const talk = new SmallTalk();
    talk.comeUpTo("smith");
    const { words, goOn } = card(talk);
    const heard = [words()];
    for (let more = 0; more < 3; more += 1) {
      goOn();
      heard.push(words());
    }
    expect(heard).toEqual(["one", "two", "three", "one"]);
  });

  it("says the same while the card is only drawn anew, and something new to whoever comes back", () => {
    const talk = new SmallTalk();
    talk.comeUpTo("smith");
    expect(card(talk).words()).toBe("one");
    expect(card(talk).words()).toBe("one");
    talk.comeUpTo("priest");
    expect(card(talk, PRIEST).words()).toBe("amen");
    talk.comeUpTo("smith");
    expect(card(talk).words()).toBe("two");
  });
});
