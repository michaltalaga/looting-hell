import type { AccountStatus } from "../../domain/ports/accountStatus";
import type { CampHeadStart } from "../../domain/ports/campHeadStart";
import type { Unsubscribe } from "../../domain/ports/eventBus";
import type { GameLibrary } from "../../domain/ports/gameLibrary";
import type { PageNavigator } from "../../domain/ports/pageNavigator";
import type { BandStart } from "../../domain/rules/bandStart";
import type { CampaignContext } from "../campaignContext";
import { createCampaign } from "../newCampaign";
import type { GamesIntent, GamesView } from "../view/gamesView";
import type { GamesStage, GamesState, OfferedStarts } from "./gamesModel";
import { chosenStart, GAMES_ARRIVAL, gamesViewModel } from "./gamesModel";

export interface GamesDependencies {
  readonly view: GamesView;
  readonly library: GameLibrary;
  readonly navigator: PageNavigator;
  readonly account: AccountStatus;
  readonly headStart: CampHeadStart;
  /** The rules a new game is made with. */
  readonly context: CampaignContext;
  /** How every new band starts, unless the player may choose otherwise and does. */
  readonly usualStart: BandStart;
  /** The ways to choose from once the player has a game already. */
  readonly laterStarts: readonly BandStart[];
  /** Resolves to the ways to choose from that an admin has at any time; to none for anybody else. */
  readonly adminStarts: () => Promise<readonly BandStart[]>;
}

export const NOT_CREATED = "The new game couldn't be saved. Try again.";
export const NOT_DELETED = "The game couldn't be deleted. Try again.";

/** Connects the games screen to the player's saved games: lists them, opens one, deletes one, or starts a new one with the warband chosen. */
export class GamesController {
  private readonly deps: GamesDependencies;
  private state: GamesState;
  private adminStarts: readonly BandStart[] = [];

  constructor(deps: GamesDependencies) {
    this.deps = deps;
    this.state = { ...GAMES_ARRIVAL, startId: deps.usualStart.id };
  }

  start(): Unsubscribe {
    const stop = this.deps.view.onIntent((intent) => void this.handle(intent));
    this.render();
    void this.deps.account.signedIn().then((signedIn) => this.update({ signedIn }));
    void this.deps.adminStarts().then((starts) => {
      this.adminStarts = starts;
      this.render();
    });
    void this.load();
    return stop;
  }

  /** Carries out one intent; resolves once the store of games has answered. Input waits while the store is busy. */
  async handle(intent: GamesIntent): Promise<void> {
    if (this.state.busy) return;
    this.update({ notice: null });
    switch (intent.type) {
      case "continue":
        return this.deps.navigator.open("camp", { game: intent.gameId });
      case "askDelete":
        return this.update({ confirming: intent.gameId });
      case "keep":
        return this.update({ confirming: null });
      case "delete":
        return this.remove(intent.gameId);
      case "newGame":
        return this.update({ stage: "choose", confirming: null });
      case "chooseStart":
        return this.update({ startId: intent.startId });
      case "pick":
        return this.create(intent.warbandTypeId);
      case "back":
        return this.state.stage === "choose" ? this.update({ stage: "list" }) : this.deps.navigator.open("title");
      case "signIn":
        return this.deps.navigator.open("account");
      case "retry":
        return this.load();
    }
  }

  /** Fetches the list of games; the list is shown unless the player has moved on meanwhile. */
  private async load(): Promise<void> {
    this.update({ stage: "loading" });
    let stage: GamesStage;
    try {
      const games = await this.deps.library.list();
      this.state = { ...this.state, games };
      stage = "list";
      // The game played last is the one most likely opened.
      if (games[0]) this.deps.headStart.begin(games[0].warbandTypeId);
    } catch {
      stage = "failed";
    }
    this.update(this.state.stage === "loading" ? { stage } : {});
  }

  private async create(warbandTypeId: string): Promise<void> {
    this.update({ busy: true });
    try {
      const gameId = await this.deps.library.create(createCampaign(this.deps.context, warbandTypeId, chosenStart(this.state, this.offered)));
      this.deps.navigator.open("camp", { game: gameId });
    } catch {
      this.update({ busy: false, notice: NOT_CREATED });
    }
  }

  private async remove(gameId: string): Promise<void> {
    this.update({ busy: true });
    try {
      await this.deps.library.remove(gameId);
      this.update({ busy: false, confirming: null, games: this.state.games.filter((game) => game.id !== gameId) });
    } catch {
      this.update({ busy: false, confirming: null, notice: NOT_DELETED });
    }
  }

  /** The ways this player may have a new band start as things are now. */
  private get offered(): OfferedStarts {
    if (this.adminStarts.length > 0) return { starts: this.adminStarts, forAdmin: true };
    return { starts: this.state.games.length > 0 ? this.deps.laterStarts : [this.deps.usualStart], forAdmin: false };
  }

  private update(change: Partial<GamesState>): void {
    this.state = { ...this.state, ...change };
    this.render();
  }

  private render(): void {
    this.deps.view.render(gamesViewModel(this.state, this.deps.context, this.offered));
  }
}
