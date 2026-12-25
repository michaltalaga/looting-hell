// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { PresenceTimer } from "../../../src/infrastructure/time/presenceTimer";

const MS = 1000;
const HOUR = 3600;

let now: number;
let hidden: boolean;
let page: Document;
let timer: PresenceTimer;

const pass = (seconds: number) => void (now += seconds * MS);
const touch = () => page.dispatchEvent(new Event("pointermove"));
const turn = (away: boolean) => {
  hidden = away;
  page.dispatchEvent(new Event("visibilitychange"));
};

beforeEach(() => {
  now = 0;
  hidden = false;
  page = document.implementation.createHTMLDocument();
  Object.defineProperty(page, "hidden", { get: () => hidden });
  timer = new PresenceTimer(page, { now: () => now });
});

describe("the time played", () => {
  it("is what passed since it was last asked, in whole seconds, the rest kept for the next", () => {
    pass(10.6);
    expect(timer.take()).toBe(10);
    pass(0.4);
    expect(timer.take()).toBe(1);
    expect(timer.take()).toBe(0);
  });

  it("stands still while the page is out of sight", () => {
    pass(5);
    turn(true);
    pass(HOUR);
    turn(false);
    pass(5);
    expect(timer.take()).toBe(10);
  });

  it("doesn't count a game left open with nobody at it, but does one looked on at for a while", () => {
    pass(60);
    touch();
    pass(60);
    expect(timer.take()).toBe(120);
    pass(HOUR);
    touch();
    expect(timer.take()).toBeLessThan(HOUR / 10);
  });

  it("never runs backwards when the computer's clock is set back", () => {
    pass(-HOUR);
    touch();
    pass(5);
    expect(timer.take()).toBe(5);
  });
});
