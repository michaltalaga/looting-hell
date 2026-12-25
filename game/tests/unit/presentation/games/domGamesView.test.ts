// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FigureModel, GamesIntent, GamesViewModel, StartsModel } from "../../../../src/application/games/gamesView";
import { DomGamesView } from "../../../../src/presentation/games/domGamesView";

const LEADER: FigureModel = { name: "Mother Geertruy", role: "Matriarch", leader: true, skin: "#d9a882", upper: "#8a3a2a", lower: "#4a3b30", skirt: true, armour: "#6e6e6e", feet: "#3a2a1e", hat: true };
const RIOTER: FigureModel = { ...LEADER, name: "Grietje", role: "Rioter", leader: false, skirt: false, armour: null, hat: false };

const listOf = (confirming: boolean, guestNote: string | null = null): GamesViewModel => ({
  screen: {
    kind: "list",
    guestNote,
    games: [
      { gameId: "g1", warbandName: "Mad Meg's mob", emblem: LEADER, battlesLabel: "No battles yet", savedAt: Date.UTC(2026, 11, 16, 12), confirmingDelete: confirming },
      { gameId: "g2", warbandName: "Lost band", emblem: null, battlesLabel: "2 battles fought", savedAt: Date.UTC(2026, 11, 15, 12), confirmingDelete: false },
    ],
  },
  busy: false,
  notice: null,
});

const choosing = (starts: StartsModel | null = null): GamesViewModel => ({
  screen: {
    kind: "choose",
    starts,
    warbands: [{ warbandTypeId: "mob", name: "Mad Meg's mob", tagline: "Fearless", figures: [LEADER, RIOTER], rosterLabel: "Matriarch, Rioter", abilities: [{ name: "Riot", rule: "Starts riots." }], chooseLabel: "Lead Mad Meg's mob" }],
  },
  busy: false,
  notice: null,
});

describe("games screen in the DOM", () => {
  let root: HTMLElement;
  let view: DomGamesView;
  let intents: GamesIntent[];

  beforeEach(() => {
    root = document.createElement("div");
    document.body.append(root);
    view = new DomGamesView(root);
    intents = [];
    view.onIntent((intent) => intents.push(intent));
  });

  afterEach(() => root.remove());

  const button = (name: string) => {
    const found = [...root.querySelectorAll("button")].find((candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent) === name);
    if (!found) throw new Error(`No button "${name}"`);
    return found;
  };

  it("shows each saved game as a card, with its leader as a painted figure, and reports clicks", () => {
    view.render(listOf(false));
    expect([...root.querySelectorAll("[data-game]")].map((card) => card.getAttribute("data-game"))).toEqual(["g1", "g2"]);
    expect(root.querySelector('[data-game="g1"] svg')?.getAttribute("aria-label")).toBe("Mother Geertruy, Matriarch");
    expect(root.querySelector('[data-game="g2"] svg')).toBeNull();
    expect(root.querySelector('[data-game="g1"]')?.textContent).toContain("Last played");
    button("Continue").click();
    button("Delete Mad Meg's mob").click();
    button("New game").click();
    button("Main menu").click();
    expect(intents).toEqual([{ type: "continue", gameId: "g1" }, { type: "askDelete", gameId: "g1" }, { type: "newGame" }, { type: "back" }]);
  });

  it("asks before deleting", () => {
    view.render(listOf(true));
    expect(root.querySelector('[data-game="g1"]')?.textContent).toContain("Delete this game for good?");
    button("Delete").click();
    button("Keep").click();
    expect(intents).toEqual([{ type: "delete", gameId: "g1" }, { type: "keep" }]);
  });

  it("offers a guest a way to sign in", () => {
    view.render(listOf(false, "Sign in to keep your games."));
    expect(root.textContent).toContain("Sign in to keep your games.");
    button("Sign in").click();
    expect(intents).toEqual([{ type: "signIn" }]);
  });

  it("shows each warband with its fighters, roster and abilities, and reports the choice", () => {
    view.render(choosing());
    const card = root.querySelector('[data-warband="mob"]');
    expect(card?.querySelectorAll("svg.figure")).toHaveLength(2);
    expect(card?.querySelectorAll("svg.figure-leader")).toHaveLength(1);
    expect(card?.textContent).toContain("Riot");
    button("Lead Mad Meg's mob").click();
    button("Back").click();
    expect(intents).toEqual([{ type: "pick", warbandTypeId: "mob" }, { type: "back" }]);
  });

  it("offers the ways a band may start, the one chosen marked and explained, and reports another", () => {
    view.render(choosing({ choices: [{ id: "ready", name: "Ready band", chosen: true }, { id: "leader", name: "Leader only", chosen: false }], note: "All of them." }));
    expect(button("Ready band").getAttribute("aria-pressed")).toBe("true");
    expect(button("Leader only").getAttribute("aria-pressed")).toBe("false");
    expect(root.textContent).toContain("All of them.");
    button("Leader only").click();
    expect(intents).toEqual([{ type: "chooseStart", startId: "leader" }]);
  });

  it("waits, fails, and says what went wrong", () => {
    view.render({ screen: { kind: "loading" }, busy: false, notice: null });
    expect(root.querySelector('[data-testid="games-loading"]')).not.toBeNull();
    view.render({ screen: { kind: "failed", message: "Unreachable." }, busy: false, notice: "Try later." });
    expect(root.textContent).toContain("Unreachable.");
    expect(root.querySelector('[role="alert"]')?.textContent).toBe("Try later.");
    button("Try again").click();
    expect(intents).toEqual([{ type: "retry" }]);
  });

  it("takes no clicks while busy", () => {
    view.render({ ...listOf(false), busy: true });
    expect(button("Continue").disabled).toBe(true);
    expect(root.querySelector(".games-app")?.getAttribute("aria-busy")).toBe("true");
  });

  it("keeps the keyboard's place across a redraw", () => {
    view.render(listOf(false));
    button("New game").focus();
    view.render(listOf(false));
    expect(document.activeElement).toBe(button("New game"));
  });

  it("stops reporting when the listener leaves", () => {
    const heard: GamesIntent[] = [];
    const stop = view.onIntent((intent) => heard.push(intent));
    stop();
    view.render(listOf(false));
    button("Continue").click();
    expect(heard).toEqual([]);
  });
});
