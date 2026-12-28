// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { PageLayer } from "../../../../../src/presentation/dom/ui/pageLayer";
import { Changes } from "../../../../../src/presentation/ui/changes";
import type { LaidAt } from "../../../../../src/presentation/ui/layer";
import { box, live } from "../../../../../src/presentation/ui/pieces";

let layer: PageLayer;
const find = (selector: string) => layer.element.querySelector<HTMLElement>(selector);
const AT: LaidAt = { spot: { x: 40, y: 90 }, order: 7 };

beforeEach(() => {
  layer = new PageLayer();
  document.body.replaceChildren(layer.element);
});

describe("what lies over a picture on a page", () => {
  it("stands on its spot, as large as what it is laid over, and isn't seen while that isn't", () => {
    const tag = layer.lay(box({ name: "tag" }));
    tag.put({ ...AT, size: { width: 30, height: 60 } });
    const { style } = find(".tag")!;
    expect(style.transform).toContain("translate(40px, 90px)");
    expect([style.width, style.height, style.zIndex, style.display]).toEqual(["30px", "60px", "7", ""]);
    tag.put(null);
    expect(style.display).toBe("none");
    tag.put(AT);
    expect(style.display).toBe("");
    tag.take();
    expect(find(".tag")).toBeNull();
  });

  it("hangs at an edge of the picture, where only how far down it is counts", () => {
    layer.lay(box({ name: "sign" })).put({ ...AT, edge: "left" });
    expect(find(".sign")?.dataset["edge"]).toBe("left");
    expect(find(".sign")?.style.transform).toBe("translateY(90px)");
  });

  it("covers a thing in its own outline, under all that is laid, with the light it is given, and nothing while the thing can't be seen", () => {
    layer.lay(box({ name: "tag" })).put(AT);
    const covering = layer.cover(box({ name: "covering" }));
    covering.over([{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 50, y: 80 }, { x: 0, y: 80 }], 0.5, 3);
    const covers = find(".covering")!;
    expect(covers.parentElement).toBe(layer.element.firstElementChild);
    expect(covers.style.getPropertyValue("--outline")).toMatch(/^polygon\(/);
    expect([covers.style.getPropertyValue("--light"), covers.style.zIndex]).toEqual(["0.50", "3"]);
    covering.over([], 1, 3);
    expect(covers.style.display).toBe("none");
    covering.take();
    expect(find(".covering")).toBeNull();
  });

  it("goes on showing what changes by itself, until it is taken away", () => {
    const changes = new Changes();
    let name = "one";
    const tag = layer.lay(live(changes.listen, () => box({ name })));
    const element = find(".one");
    name = "two";
    changes.tell();
    expect(find(".two")).toBe(element);
    tag.take();
    name = "three";
    changes.tell();
    expect(element?.className).toBe("two");
  });

  it("lights all of it up, and puts all of it out of sight", () => {
    layer.lightAll(true);
    expect(layer.element.classList.contains("all-lit")).toBe(true);
    layer.lightAll(false);
    layer.setShown(false);
    expect([layer.element.classList.contains("all-lit"), layer.element.hidden]).toEqual([false, true]);
  });
});
