// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FigureModel } from "../../../../src/application/view/figureModel";
import type { BandMemberModel, GamesIntent, GamesView, GamesViewModel, StartsModel } from "../../../../src/application/view/gamesView";
import { domGamesView } from "../../../../src/presentation/dom/games/domGamesView";
import { LOOK, whoIsIn } from "../camp/campFixtures";
import { sumsInWords } from "../dom/asSeen";

const LEADER: FigureModel = { name: "Mother Geertruy", role: "Matriarch", leader: true, skin: "#d9a882", upper: "#8a3a2a", lower: "#4a3b30", skirt: true, armour: "#6e6e6e", feet: "#3a2a1e", hat: true };
const RIOTER: FigureModel = { ...LEADER, name: "Grietje", role: "Rioter", leader: false, skirt: false, armour: null, hat: false };

const BAND: readonly BandMemberModel[] = [{ recruitId: "leader", lastingInjuries: [], figure: LEADER, recovering: false }, { recruitId: "rioter", lastingInjuries: [], figure: RIOTER, recovering: true }];
const SAVED_AT = Date.UTC(2026, 11, 16, 12);

const listOf = (confirming: boolean, guestNote: string | null = null, band = BAND): GamesViewModel => ({
  screen: {
    kind: "list",
    noGames: "No games yet.",
    guestNote,
    games: [
      { gameId: "g1", warbandTypeId: "mob", warbandName: "Mad Meg's mob", band, fundsLabel: "340 gold", timeLabel: "After 4 battles", savedAt: SAVED_AT, confirmingDelete: confirming },
      { gameId: "g2", warbandTypeId: "gone", warbandName: "Lost band", band: [], fundsLabel: null, timeLabel: "After 2 battles", savedAt: SAVED_AT, confirmingDelete: false },
    ],
  },
  busy: false,
  notice: null,
});

const choosing = (starts: StartsModel | null = null): GamesViewModel => ({
  screen: {
    kind: "choose",
    starts,
    warbands: [{ warbandTypeId: "mob", name: "Mad Meg's mob", tagline: "Fearless", band: BAND, fundsLabel: "500 gold", rosterLabel: "Matriarch, Rioter", abilities: [{ name: "Riot", rule: "Finds 1 gold.", from: null }], chooseLabel: "Lead Mad Meg's mob" }],
  },
  busy: false,
  notice: null,
});

describe("games screen in the DOM", () => {
  let root: HTMLElement;
  let view: GamesView;
  let intents: GamesIntent[];
  /** The pictures asked for: of which warband's fighter, and whether hurt. */
  let pictured: [string, string, boolean][];

  beforeEach(() => {
    root = document.createElement("div");
    document.body.append(root);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe(): void {}
        disconnect(): void {}
      },
    );
    pictured = [];
    view = domGamesView(root, {
      settingFor: (warband) => ({
        look: LOOK,
        pictures: {
          fighter: (_look, likeness, recovering) => {
            pictured.push([warband, whoIsIn(likeness), recovering]);
            return Promise.resolve(null);
          },
          turntable: () => Promise.resolve(null),
          relic: () => Promise.resolve(null),
          weapon: () => Promise.resolve(null),
        },
      }),
    });
    intents = [];
    view.onIntent((intent) => intents.push(intent));
  });

  afterEach(() => {
    root.remove();
    vi.unstubAllGlobals();
  });

  const button = (name: string) => {
    const found = [...root.querySelectorAll("button")].find((candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent) === name);
    if (!found) throw new Error(`No button "${name}"`);
    return found;
  };

  const troop = (id: string) => root.querySelector<HTMLElement>(`[data-game="${id}"], [data-warband="${id}"]`);
  const bandOf = (id: string) => [...troop(id)?.querySelectorAll('[role="img"]') ?? []].map((one) => one.getAttribute("aria-label"));
  const pictureOf = (id: string) => troop(id)?.querySelector<HTMLElement>(".troop-picture") ?? null;

  it("shows each saved game's whole band, its gold and how far it has come, and reports clicks", () => {
    view.render(listOf(false));
    expect([...root.querySelectorAll("[data-game]")].map((game) => game.getAttribute("data-game"))).toEqual(["g1", "g2"]);
    expect(bandOf("g1")).toEqual(["Mother Geertruy, Matriarch", "Grietje, Rioter"]);
    expect(pictured).toEqual([["mob", "leader", false], ["mob", "rioter", true]]);
    for (const told of ["340 gold", "After 4 battles", "Last played"]) expect(troop("g1")?.textContent).toContain(told);
    expect(sumsInWords(root)).toEqual([]);
    // A warband the game no longer has can't be drawn, nor its gold told.
    expect(bandOf("g2")).toEqual([]);
    expect(troop("g2")?.querySelector(".gold")).toBeNull();
    button("Continue").click();
    button("Delete Mad Meg's mob").click();
    button("New game").click();
    button("Main menu").click();
    expect(intents).toEqual([{ type: "continue", gameId: "g1" }, { type: "askDelete", gameId: "g1" }, { type: "newGame" }, { type: "back" }]);
  });

  it("names everybody once, though a drawing with a name of its own stands in for a picture that can't be taken", async () => {
    view.render(listOf(false));
    await expect.poll(() => troop("g1")?.querySelectorAll("svg.figure").length).toBe(BAND.length);
    const heard = [...troop("g1")?.querySelectorAll('[role="img"]') ?? []].filter((one) => !one.closest('[aria-hidden="true"]'));
    expect(heard.map((one) => one.getAttribute("aria-label"))).toEqual(["Mother Geertruy, Matriarch", "Grietje, Rioter"]);
  });

  it("goes on with a game when its band is clicked, but not while it waits or asks whether to delete it", () => {
    view.render({ ...listOf(false), busy: true });
    pictureOf("g1")?.click();
    view.render(listOf(true));
    pictureOf("g1")?.click();
    expect(intents).toEqual([]);
    view.render(listOf(false));
    pictureOf("g1")?.click();
    expect(intents).toEqual([{ type: "continue", gameId: "g1" }]);
  });

  it("keeps a band as it stands when the screen is drawn again, unless somebody in it has changed", () => {
    view.render(listOf(false));
    const before = pictureOf("g1")?.firstElementChild;
    view.render(listOf(true));
    expect(pictureOf("g1")?.firstElementChild).toBe(before);
    view.render(listOf(false, null, BAND.slice(0, 1)));
    expect(pictureOf("g1")?.firstElementChild).not.toBe(before);
    expect(bandOf("g1")).toHaveLength(1);
  });

  it("asks before deleting", () => {
    view.render(listOf(true));
    expect(troop("g1")?.textContent).toContain("Delete this game for good?");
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

  it("shows each warband with its fighters, gold, roster and abilities, and reports the choice, made at its button or on the band itself", () => {
    view.render(choosing());
    expect(bandOf("mob")).toHaveLength(2);
    for (const told of ["500 gold", "Matriarch, Rioter", "Finds 1 gold."]) expect(troop("mob")?.textContent).toContain(told);
    expect(sumsInWords(root)).toEqual([]);
    button("Lead Mad Meg's mob").click();
    pictureOf("mob")?.click();
    button("Back").click();
    expect(intents).toEqual([{ type: "pick", warbandTypeId: "mob" }, { type: "pick", warbandTypeId: "mob" }, { type: "back" }]);
  });

  it("offers the ways a band may start, the one chosen marked and explained, and reports another", () => {
    view.render(choosing({ choices: [{ id: "ready", name: "Ready band", chosen: true }, { id: "leader", name: "Leader only", chosen: false }], note: "All of them.", forAdmin: false }));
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
