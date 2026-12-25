import { describe, expect, it } from "vitest";
import type { TitleCue, TitleInput } from "../../../src/application/title/titleFlow";
import type { TitleView, TitleViewModel } from "../../../src/application/title/titleView";
import { composeTitle, TITLE_STYLES } from "../../../src/composition/composeTitle";

class FakeView implements TitleView {
  readonly models: TitleViewModel[] = [];
  render(model: TitleViewModel): void {
    this.models.push(model);
  }
  cue(_cue: TitleCue): void {}
  onInput(_listener: (input: TitleInput) => void) {
    return () => {};
  }
}

const settings = { read: () => null, write: () => {} };
const navigator = { open: () => {} };
const options = { open: () => {} };
const account = { signedIn: () => Promise.resolve(false) };
const release = { version: null, changedAt: "2026-12-25T12:00:00Z" };

describe("compose title", () => {
  it("offers six title screens, each with its own id", () => {
    expect(TITLE_STYLES).toHaveLength(6);
    expect(new Set(TITLE_STYLES.map((style) => style.id)).size).toBe(TITLE_STYLES.length);
  });

  it("opens on the screen the address asks for, from every screen the game has", () => {
    for (const style of TITLE_STYLES) {
      const view = new FakeView();
      composeTitle({ view, settings, navigator, account, options, release, requestedStyle: style.id }).start();
      expect(view.models.at(-1)?.styleId).toBe(style.id);
    }
  });

  it("takes another list of screens in place of the game's", () => {
    const view = new FakeView();
    composeTitle({ view, settings, navigator, account, options, release, styles: [{ id: "plain", name: "Plain", introMs: 0, mount: () => ({ cue: () => {} }) }] }).start();
    expect(view.models.at(-1)?.styleId).toBe("plain");
  });
});
