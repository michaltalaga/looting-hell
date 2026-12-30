import { beforeEach, describe, expect, it, vi } from "vitest";
import { secondsOf, Speech } from "../../../../src/presentation/speech/speech";

const SHORT = "No.";
const LONG = "The bridge was here before me, and it will be here after you, whatever you paid for it.";
/** In seconds. */
const STEP = 0.05;

let speech: Speech;
const said = () => speech.spoken.map(({ by, words }) => `${by}: ${words}`);
/** Goes on in small steps, as pictures do. */
const goOn = (seconds: number) => {
  for (let passed = 0; passed < seconds; passed += STEP) speech.pass(STEP);
};

beforeEach(() => {
  speech = new Speech();
});

describe("what people in a scene say", () => {
  it("is said for as long as it takes to read, and is then gone by itself", () => {
    expect(secondsOf(LONG)).toBeGreaterThan(secondsOf(SHORT));
    const over = vi.fn();
    speech.say([{ by: "a", words: LONG }], over);
    goOn(secondsOf(SHORT) + 1);
    expect(said()).toEqual([`a: ${LONG}`]);
    expect(over).not.toHaveBeenCalled();
    goOn(secondsOf(LONG));
    expect(said()).toEqual([]);
    expect(over).toHaveBeenCalledOnce();
    goOn(10);
    expect(over).toHaveBeenCalledOnce();
  });

  it("begins to go only at its end", () => {
    speech.say([{ by: "a", words: SHORT }]);
    goOn(secondsOf(SHORT) / 2);
    expect(speech.spoken.map(({ isEnding }) => isEnding)).toEqual([false]);
    goOn(secondsOf(SHORT) / 2 - 2 * STEP);
    expect(speech.spoken.map(({ isEnding }) => isEnding)).toEqual([true]);
  });

  it("comes one line at a time where one answers another, none of them passed over by a late picture", () => {
    const over = vi.fn();
    speech.say([{ by: "a", words: "Anything to declare?" }, { by: "b", words: SHORT }, { by: "a", words: "Pass." }], over);
    const heard = [said()];
    for (let picture = 0; picture < 3; picture += 1) {
      speech.pass(100);
      heard.push(said());
    }
    expect(heard).toEqual([["a: Anything to declare?"], [`b: ${SHORT}`], ["a: Pass."], []]);
    expect(over).toHaveBeenCalledOnce();
  });

  it("goes on beside what others say", () => {
    speech.say([{ by: "a", words: LONG }]);
    speech.say([{ by: "b", words: SHORT }]);
    expect(said()).toEqual([`a: ${LONG}`, `b: ${SHORT}`]);
    goOn(secondsOf(SHORT) + STEP);
    expect(said()).toEqual([`a: ${LONG}`]);
  });

  it("is left off by whoever says something else, whose first words then never come to their end", () => {
    const [left, over] = [vi.fn(), vi.fn()];
    speech.say([{ by: "a", words: LONG }, { by: "b", words: SHORT }], left);
    const [before] = speech.spoken;
    speech.say([{ by: "a", words: LONG }], over);
    expect(said()).toEqual([`a: ${LONG}`]);
    expect(speech.spoken[0]?.key).not.toBe(before?.key);
    goOn(20);
    expect(left).not.toHaveBeenCalled();
    expect(over).toHaveBeenCalledOnce();
  });

  it("may be followed by something else as soon as it is over", () => {
    speech.say([{ by: "a", words: SHORT }], () => speech.say([{ by: "a", words: LONG }]));
    speech.pass(secondsOf(SHORT));
    expect(said()).toEqual([`a: ${LONG}`]);
  });
});
