// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { elementOf } from "../../../../../src/presentation/dom/ui/pageSurface";
import { DeathList } from "../../../../../src/presentation/muster/measuring/deathList";
import { UndertakerTag } from "../../../../../src/presentation/muster/measuring/undertakerTag";

const WHO = { id: "undertaker", name: "Gillis Verhulst", trade: "The Undertaker" };
/** His tag as he stands at the right of those who go, nobody on his page yet, and the button it is on a page. */
const tagged = () => {
  const list = new DeathList();
  const talks: (() => void)[] = [];
  const tag = new UndertakerTag(WHO, list, { nameOf: (id) => (id === "gone" ? null : `Name ${id}`), speak: (over) => talks.push(over) });
  tag.tell(1);
  return { list, tag, talks, button: elementOf(tag.over.tag) as HTMLButtonElement };
};
const page = (button: HTMLElement) => [...button.querySelectorAll(".undertaker-page li")].map((line) => line.getAttribute("aria-label") ?? line.textContent);

describe("what is told of The Undertaker who measures the living", () => {
  it("is who he is, and no page while nobody is on it", () => {
    const { button } = tagged();
    expect(button.textContent).toContain(WHO.name);
    expect(button.textContent).toContain(WHO.trade);
    expect(button.querySelector(".undertaker-page")).toBeNull();
  });

  it("is his page as it is by now, but for whoever has left the band", () => {
    const { list, tag, button } = tagged();
    list.bringUpToDate(["a", "gone", "b"]);
    tag.tell(1);
    expect(page(button)).toEqual(["Name a", "Name b"]);
    list.bringUpToDate(["b"]);
    tag.tell(1);
    expect(page(button)).toEqual(["Name a, crossed out", "Name b"]);
  });

  it("is left as it is while nothing changes, so that what is read stays", () => {
    const { list, tag, button } = tagged();
    list.bringUpToDate(["a"]);
    tag.tell(1);
    const shown = button.querySelector(".undertaker-page");
    tag.tell(1.2);
    expect(button.querySelector(".undertaker-page")).toBe(shown);
  });

  it("gives way to his words once he is spoken to, until he has said them", () => {
    const { button, talks } = tagged();
    button.click();
    expect(talks).toHaveLength(1);
    expect(button.textContent).toBe("");
    talks[0]!();
    expect(button.textContent).toContain(WHO.name);
  });
});
