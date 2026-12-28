// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
import { largeSheet } from "../../../../src/presentation/dom/largeSheet";

it("a sheet laid over the screen is closed by Escape, which what lies under it doesn't hear, as it does any other key", () => {
  const [onClose, heard] = [vi.fn(), vi.fn()];
  const sheet = largeSheet({ label: "Statistics", testId: "statistics", close: { label: "Close", onClose } }, "Numbers");
  document.body.replaceChildren(sheet);
  document.body.addEventListener("keydown", heard);
  const press = (key: string) => sheet.querySelector("button")?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  press("Escape");
  expect(onClose).toHaveBeenCalledOnce();
  expect(heard).not.toHaveBeenCalled();
  press("a");
  expect(onClose).toHaveBeenCalledOnce();
  expect(heard).toHaveBeenCalledOnce();
});
