import type { GamePage, PageNavigator, PageQuery } from "../../domain/ports/pageNavigator";

/** Opens a page of the game by its address, through the browser's location or a test's stand-in. */
export class LocationNavigator implements PageNavigator {
  private readonly assign: (url: string) => void;
  private readonly addresses: Readonly<Record<GamePage, string>>;

  constructor(assign: (url: string) => void, addresses: Readonly<Record<GamePage, string>>) {
    this.assign = assign;
    this.addresses = addresses;
  }

  open(page: GamePage, query: PageQuery = {}): void {
    const search = new URLSearchParams(query).toString();
    this.assign(search ? `${this.addresses[page]}?${search}` : this.addresses[page]);
  }
}

/** Where each page of the game is served. */
export const PAGE_ADDRESSES: Readonly<Record<GamePage, string>> = {
  title: "./",
  games: "games.html",
  camp: "camp.html",
  skirmish: "battle.html",
  account: "/account",
};
