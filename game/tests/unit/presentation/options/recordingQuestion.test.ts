// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { askOnceToRecord } from "../../../../src/composition/composePlayRecorder";
import { composeOptions } from "../../../../src/composition/composeOptions";
import { PageSurface } from "../../../../src/presentation/dom/ui/pageSurface";

const kept = new Map<string, string>();
const settings = { read: (key: string) => kept.get(key) ?? null, write: (key: string, value: string) => void kept.set(key, value) };
const question = () => document.body.querySelector<HTMLElement>("[data-testid=recording-question]");
const press = (words: string) => [...question()!.querySelectorAll("button")].find((button) => button.textContent === words)!.click();

/** A player opens the page. */
function visit(canBeRecorded = true) {
  document.body.replaceChildren();
  const options = composeOptions(settings, "", canBeRecorded);
  askOnceToRecord(settings, options, new PageSurface(document.body));
  return options;
}

const dialogs = HTMLDialogElement.prototype as Partial<Pick<HTMLDialogElement, "showModal" | "close">>;
beforeEach(() => {
  kept.clear();
  // jsdom has no dialogs of its own.
  dialogs.showModal = vi.fn();
  dialogs.close = function(this: HTMLDialogElement) {
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(() => {
  delete dialogs.showModal;
  delete dialogs.close;
});

describe("the question whether a player may be recorded", () => {
  it.each([["Yes, record me", "on"], ["No, thanks", "off"]])("is answered with %s once, and not asked again", (answer, said) => {
    const { recording } = visit();
    press(answer);
    expect(recording?.chosen.id).toBe(said);
    expect(question()).toBeNull();
    expect(visit().recording?.chosen.id).toBe(said);
    expect(question()).toBeNull();
  });

  it("closed without an answer has none, and is asked again on the next visit", () => {
    const { recording } = visit();
    question()!.dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(question()).toBeNull();
    expect(recording?.chosen.id).toBe("off");
    visit();
    expect(question()).not.toBeNull();
  });

  it("isn't asked where nobody is recorded", () => {
    visit(false);
    expect(question()).toBeNull();
  });
});
