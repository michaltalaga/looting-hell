// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import type { ClientModel } from "../../../../../src/application/view/haulModel";
import { ClientTag } from "../../../../../src/presentation/camp/loot/clientTag";
import { PriceTag } from "../../../../../src/presentation/camp/loot/priceTag";
import { elementOf } from "../../../../../src/presentation/dom/ui/pageSurface";
import { box } from "../../../../../src/presentation/ui/pieces";

const CLIENT: ClientModel = { villagerId: "fence", name: "Lambrecht", trade: "Fence", waits: "Waits for the strongbox", verdict: "Pays 90 gold", isServed: true, takes: null };

describe("what is read over whoever had the mission done", () => {
  const laid = (tag: ClientTag) => {
    const page = elementOf(box({}, tag.piece));
    return () => page.querySelector<HTMLElement>('[data-testid="client"]')!;
  };

  it("is who they are and what they wait for, and what comes of that only once they have heard", () => {
    const tag = new ClientTag(CLIENT);
    const client = laid(tag);
    expect(client().textContent).toContain(CLIENT.name);
    expect(client().textContent).toContain(CLIENT.waits);
    expect(client().textContent).not.toContain(CLIENT.verdict);
    tag.answer();
    expect(client().textContent).toContain(CLIENT.verdict);
    expect(client().textContent).not.toContain(CLIENT.waits);
    expect(client().classList.contains("served")).toBe(true);
  });

  it("tells one who refuses to pay from one who pays", () => {
    const tag = new ClientTag({ ...CLIENT, isServed: false });
    const client = laid(tag);
    expect(client().classList.contains("refuses")).toBe(false);
    tag.answer();
    expect(client().classList.contains("refuses")).toBe(true);
    expect(client().classList.contains("served")).toBe(false);
  });
});

describe("the price of a thing", () => {
  it("is there to be read only while it is told, and is never read out, as the sum it goes into is", () => {
    const tag = new PriceTag("40 gold");
    const page = elementOf(box({}, tag.piece));
    const price = () => page.querySelector<HTMLElement>(".find-price")!;
    expect(price().classList.contains("told")).toBe(false);
    expect(price().getAttribute("aria-hidden")).toBe("true");
    tag.tell(true);
    expect(price().classList.contains("told")).toBe(true);
    tag.tell(false);
    expect(price().classList.contains("told")).toBe(false);
  });
});
