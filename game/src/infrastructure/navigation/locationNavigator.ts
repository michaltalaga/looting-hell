import type { GamePage, PageNavigator } from "../../domain/ports/pageNavigator";

/** Opens a page of the game by its address, through the browser's location or a test's stand-in. */
export class LocationNavigator implements PageNavigator {
  private readonly assign: (url: string) => void;
  private readonly addresses: Readonly<Record<GamePage, string>>;

  constructor(assign: (url: string) => void, addresses: Readonly<Record<GamePage, string>>) {
    this.assign = assign;
    this.addresses = addresses;
  }

  open(page: GamePage): void {
    this.assign(this.addresses[page]);
  }
}
