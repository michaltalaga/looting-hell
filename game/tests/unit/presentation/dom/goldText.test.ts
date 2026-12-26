// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { el } from "../../../../src/presentation/dom/el.ts";
import { withGold } from "../../../../src/presentation/dom/goldText.ts";

const told = (text: string) => el("p", {}, ...withGold(text));
/** What is left of a text for the eye: "$" where the icon stands. */
const seen = (text: string) => {
  const line = told(text);
  for (const unseen of line.querySelectorAll(".unseen")) unseen.remove();
  for (const icon of line.querySelectorAll(".gold-icon")) icon.replaceWith("$");
  return line.textContent;
};

describe("a text with gold in it", () => {
  it.each([
    ["200 gold", "$200"],
    ["Upgrade · 200 gold", "Upgrade$200"],
    ["Tear down · +80 gold", "Tear down$+80"],
    ["100–160 gold", "$100–160"],
    ["−1 to 59 gold", "$−1 to 59"],
    ["Rioters cost 10 gold less, looters 15 gold less.", "Rioters cost $10 less, looters $15 less."],
  ])("shows the icon and the number for %s", (text, shown) => {
    expect(seen(text)).toBe(shown);
  });

  it.each(["200 gold", "Upgrade · 200 gold", "Rioters cost 10 gold less."])("keeps its words for whoever has the page read to them: %s", (text) => {
    expect(told(text).textContent).toBe(text);
  });

  it.each(["Mammon's gold", "2 goldsmiths", "12 favour", "Level 2 of 3", ""])("leaves alone what is no sum of gold: %s", (text) => {
    expect(withGold(text)).toEqual(text ? [text] : []);
  });
});
