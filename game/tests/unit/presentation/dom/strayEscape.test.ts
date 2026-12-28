// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { hearStrayEscape } from "../../../../src/presentation/dom/strayEscape.ts";

const press = (key: string, on: EventTarget) => on.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
const click = (on: EventTarget) => on.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));

describe("Escape while nothing on the page has the keys", () => {
  let root: HTMLElement;
  let heard: string[];
  const part = (id: string) => root.querySelector(`#${id}`)!;

  beforeEach(() => {
    document.body.innerHTML = `<main><section id="screen"><div id="picture"></div><div id="card"><p id="words"></p></div></section></main>`;
    root = document.querySelector("main")!;
    heard = [];
    for (const id of ["screen", "card"]) part(id).addEventListener("keydown", (event) => heard.push(`${id} ${event instanceof KeyboardEvent ? event.key : ""}`));
    hearStrayEscape(root);
  });

  afterEach(() => {
    document.body.replaceChildren();
  });

  it("is heard where the player clicked last", () => {
    click(part("words"));
    press("Escape", document.body);
    expect(heard).toEqual(["card Escape", "screen Escape"]);
    click(part("picture"));
    press("Escape", document.body);
    expect(heard.slice(2)).toEqual(["screen Escape"]);
  });

  it("is heard around what was clicked, where that is gone since", () => {
    click(part("words"));
    part("card").remove();
    press("Escape", document.body);
    expect(heard).toEqual(["screen Escape"]);
  });

  it("is heard once where something has the keys, and other keys aren't passed on", () => {
    click(part("picture"));
    press("Escape", part("card"));
    press("Enter", document.body);
    expect(heard).toEqual(["card Escape", "screen Escape"]);
  });

  it("goes nowhere before a click, nor once all that was clicked has gone", () => {
    press("Escape", document.body);
    click(part("words"));
    part("screen").remove();
    press("Escape", document.body);
    expect(heard).toEqual([]);
  });
});
