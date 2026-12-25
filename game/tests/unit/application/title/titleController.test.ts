import { describe, expect, it } from "vitest";
import { TITLE_STYLE_SETTING, TitleController } from "../../../../src/application/title/titleController";
import type { TitleCue, TitleInput } from "../../../../src/application/title/titleFlow";
import type { TitleView, TitleViewModel } from "../../../../src/application/title/titleView";
import type { AccountStatus } from "../../../../src/domain/ports/accountStatus";
import type { GamePage, PageNavigator } from "../../../../src/domain/ports/pageNavigator";
import type { SettingStore } from "../../../../src/domain/ports/settingStore";

const STYLES = [
  { id: "woodcut", name: "Woodcut" },
  { id: "cartoon", name: "Cartoon" },
  { id: "emblem", name: "Emblem" },
];

const RELEASE = { version: "v1.2.3", changedAt: "2026-12-25T12:00:00Z" };

class FakeView implements TitleView {
  readonly models: TitleViewModel[] = [];
  readonly cues: TitleCue[] = [];
  listener: ((input: TitleInput) => void) | null = null;

  render(model: TitleViewModel): void {
    this.models.push(model);
  }

  cue(cue: TitleCue): void {
    this.cues.push(cue);
  }

  onInput(listener: (input: TitleInput) => void) {
    this.listener = listener;
    return () => {
      this.listener = null;
    };
  }

  send(...inputs: TitleInput[]): void {
    for (const input of inputs) this.listener?.(input);
  }

  get last(): TitleViewModel {
    const model = this.models.at(-1);
    if (!model) throw new Error("Nothing drawn");
    return model;
  }
}

class MemorySettings implements SettingStore {
  readonly values = new Map<string, string>();

  read(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  write(key: string, value: string): void {
    this.values.set(key, value);
  }
}

class RecordingNavigator implements PageNavigator {
  readonly opened: GamePage[] = [];

  open(page: GamePage): void {
    this.opened.push(page);
  }
}

/** A sign-in status the test answers when it chooses, as the site's does after a moment. */
class PendingAccount implements AccountStatus {
  private answer: (signedIn: boolean) => void = () => {};

  signedIn(): Promise<boolean> {
    return new Promise((resolve) => {
      this.answer = resolve;
    });
  }

  async settle(signedIn: boolean): Promise<void> {
    this.answer(signedIn);
    await Promise.resolve();
  }
}

function setUp(options: { saved?: string; requested?: string | null } = {}) {
  const view = new FakeView();
  const settings = new MemorySettings();
  if (options.saved) settings.write(TITLE_STYLE_SETTING, options.saved);
  const navigator = new RecordingNavigator();
  const account = new PendingAccount();
  const optionsView = { opened: 0, open: () => void (optionsView.opened += 1) };
  const controller = new TitleController({ view, styles: STYLES, settings, navigator, account, options: optionsView, release: RELEASE, requestedStyle: options.requested ?? null });
  const stop = controller.start();
  return { view, settings, navigator, account, optionsView, stop };
}

/** The opening ends, and the menu opens by itself. */
const openMenu = (view: FakeView) => view.send({ type: "introDone" });
const entryIndex = (view: FakeView, id: string) => view.last.entries.findIndex((entry) => entry.id === id);

describe("title controller", () => {
  it("draws the first screen's opening, and refuses a game with no screens", () => {
    const { view } = setUp();
    expect(view.last).toMatchObject({ styleId: "woodcut", stage: "intro" });
    expect(view.last.entries.map((entry) => entry.id)).toEqual(["campaign", "options", "account", "style"]);
    expect(() => new TitleController({ view, styles: [], settings: new MemorySettings(), navigator: new RecordingNavigator(), account: new PendingAccount(), options: { open: () => undefined }, release: RELEASE })).toThrow();
  });

  it("shows the screen picked last time, unless the address asks for another; an unknown one falls back", () => {
    expect(setUp({ saved: "emblem" }).view.last.styleId).toBe("emblem");
    expect(setUp({ saved: "emblem", requested: "cartoon" }).view.last.styleId).toBe("cartoon");
    expect(setUp({ saved: "gone", requested: "missing" }).view.last.styleId).toBe("woodcut");
  });

  it("shows which release the game is, from the opening on", () => {
    const { view } = setUp();
    expect(view.models[0]?.release).toContain(RELEASE.version);
    openMenu(view);
    expect(view.last.release).toBe(view.models[0]?.release);
  });

  it("opens the list of games from Campaign", () => {
    const { view, navigator } = setUp();
    openMenu(view);
    view.send({ type: "choose", index: entryIndex(view, "campaign") });
    expect(navigator.opened).toEqual(["games"]);
  });

  it("opens the options over the menu when they are chosen, never by turning them", () => {
    const { view, navigator, optionsView } = setUp();
    openMenu(view);
    const options = entryIndex(view, "options");
    view.send({ type: "point", index: options });
    view.send({ type: "turn", by: 1 });
    expect(optionsView.opened).toBe(0);
    view.send({ type: "choose" });
    expect(optionsView.opened).toBe(1);
    expect(view.last).toMatchObject({ stage: "menu", selected: options });
    expect(navigator.opened).toEqual([]);
  });

  it("offers signing in until the site says the player is signed in, then the account; either opens the account page", async () => {
    const { view, navigator, account } = setUp();
    openMenu(view);
    const signIn = entryIndex(view, "account");
    const labelBefore = view.last.entries[signIn]?.label;
    await account.settle(true);
    expect(view.last.entries[signIn]?.label).not.toBe(labelBefore);
    expect(view.last).toMatchObject({ stage: "menu" });
    view.send({ type: "choose", index: signIn });
    expect(navigator.opened).toEqual(["account"]);
  });

  it("keeps offering to sign in when the site says no one is", async () => {
    const { view, account } = setUp();
    const before = view.last.entries.map((entry) => entry.label);
    await account.settle(false);
    expect(view.last.entries.map((entry) => entry.label)).toEqual(before);
  });

  it("turns to the next screen when Title screen is chosen, keeps the choice, and replays its opening into the menu", () => {
    const { view, settings, navigator } = setUp();
    openMenu(view);
    const style = entryIndex(view, "style");
    view.send({ type: "choose", index: style });
    expect(view.last).toMatchObject({ styleId: "cartoon", stage: "intro", selected: style });
    expect(view.last.entries[style]?.value).toBe("Cartoon");
    expect(settings.read(TITLE_STYLE_SETTING)).toBe("cartoon");
    expect(navigator.opened).toEqual([]);
    view.send({ type: "introDone" });
    expect(view.last).toMatchObject({ stage: "menu", selected: style });
  });

  it("turns through the screens both ways with left and right, wrapping round", () => {
    const { view } = setUp();
    openMenu(view);
    view.send({ type: "move", by: -1 });
    view.send({ type: "turn", by: -1 });
    expect(view.last.styleId).toBe("emblem");
    view.send({ type: "turn", by: 1 });
    expect(view.last.styleId, "ignored while the new screen's opening plays").toBe("emblem");
    view.send({ type: "introDone" }, { type: "turn", by: 1 });
    expect(view.last.styleId).toBe("woodcut");
  });

  it("does nothing when left or right is pressed on an entry with no setting", () => {
    const { view, navigator } = setUp();
    openMenu(view);
    view.send({ type: "turn", by: 1 });
    expect(view.last.styleId).toBe("woodcut");
    expect(navigator.opened).toEqual([]);
  });

  it("passes every cue to the view, in the order it happened", () => {
    const { view } = setUp();
    view.send({ type: "press" }, { type: "move", by: 1 }, { type: "choose" });
    expect(view.cues.map((cue) => cue.type)).toEqual(["skipped", "opened", "moved", "chosen"]);
  });

  it("stops listening when stopped", () => {
    const { view, stop } = setUp();
    stop();
    expect(view.listener).toBeNull();
  });
});
