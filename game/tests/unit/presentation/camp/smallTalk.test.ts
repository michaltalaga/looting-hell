import { describe, expect, it } from "vitest";
import { SmallTalk } from "../../../../src/presentation/camp/smallTalk";

describe("small talk with villagers", () => {
  it("has each say one thing after another and then from the start, however often others are spoken to meanwhile", () => {
    const talk = new SmallTalk();
    const [smith, priest] = [{ id: "smith", sayings: ["one", "two", "three"] }, { id: "priest", sayings: ["amen"] }];
    const heard = [smith, smith, priest, smith, priest, smith].map((villager) => talk.next(villager));
    expect(heard).toEqual(["one", "two", "amen", "three", "amen", "one"]);
  });

  it("has them begin with what goes on in the camp as soon as there is something, and go back to the usual once there isn't", () => {
    const talk = new SmallTalk();
    const smith = { id: "smith", sayings: ["one", "two"] };
    const heard = [[], ["he snores"], ["he snores"], ["he snores"], ["he snores"], [], []].map((news) => talk.next(smith, news));
    expect(heard).toEqual(["one", "he snores", "one", "two", "he snores", "one", "two"]);
  });

  it("has nothing of somebody who has nothing to say", () => {
    expect(new SmallTalk().next({ id: "mute", sayings: [] })).toBeNull();
  });
});
