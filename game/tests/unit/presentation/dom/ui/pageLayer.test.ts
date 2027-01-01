// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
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

  it("is moved aside at an edge, no further than it takes to have all of it in the picture, by its size as it is now", () => {
    const words = layer.lay(box({ name: "words" }));
    let wide = 200;
    Object.defineProperties(find(".words")!, { offsetWidth: { get: () => wide }, offsetHeight: { get: () => 50 } });
    const within = { width: 800, height: 600 };
    /** Where the middle of its foot is put. */
    const put = (x: number, y: number) => {
      words.put({ spot: { x, y }, order: 1, within });
      return [...find(".words")!.style.transform.matchAll(/(-?[\d.]+)px/g)].map(([, pixels]) => Number(pixels));
    };
    expect(put(400, 300)).toEqual([400, 300]);
    const [left = 0, top = 0] = put(5, 5);
    expect(left - 100).toBeGreaterThan(0);
    expect(left - 100).toBeLessThan(20);
    expect(top - 50).toBeGreaterThan(0);
    expect(top - 50).toBeLessThan(20);
    expect(put(795, 300)).toEqual([800 - left, 300]);
    wide = 100;
    words.show(box({ name: "words" }));
    expect(put(795, 300)[0]).toBe(800 - left + 50);
  });

  it("is measured anew once what goes on changing in it has another size", () => {
    let resized: (entries: readonly { readonly target: Element }[]) => void = () => undefined;
    const observed = new Set<Element>();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(tell: typeof resized) {
          resized = tell;
        }
        observe = (element: Element) => observed.add(element);
        unobserve = (element: Element) => observed.delete(element);
      },
    );
    layer = new PageLayer();
    const plate = layer.lay(box({ name: "plate" }));
    const element = find(".plate")!;
    let wide = 80;
    Object.defineProperties(element, { offsetWidth: { get: () => wide }, offsetHeight: { get: () => 20 } });
    expect(plate.takes).toEqual({ width: 80, height: 20 });
    wide = 120;
    resized([...observed].map((target) => ({ target })));
    expect(plate.takes).toEqual({ width: 120, height: 20 });
    plate.take();
    expect(observed.size).toBe(0);
    vi.unstubAllGlobals();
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

  it("lights all of it up", () => {
    layer.lightAll(true);
    expect(layer.element.classList.contains("all-lit")).toBe(true);
    layer.lightAll(false);
    expect(layer.element.classList.contains("all-lit")).toBe(false);
  });
});
