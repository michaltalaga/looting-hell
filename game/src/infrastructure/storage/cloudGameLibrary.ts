import type { CampaignState } from "../../domain/model/campaign";
import type { GameLibrary, SavedGame } from "../../domain/ports/gameLibrary";

/** Where the site's Worker keeps the player's games: their account's, or a guest's named by a cookie. */
export const GAMES_ADDRESS = "/api/games";

/** Bumped whenever the saved shape changes; older saves then can't be continued. */
export const SAVE_VERSION = 1;

type Fetch = (address: string, init: RequestInit) => Promise<Response>;

/** A call to the store of games that failed: it couldn't be reached, or it refused. */
export class GameLibraryError extends Error {
  readonly status: number | null;

  constructor(status: number | null) {
    super(status === null ? "The saved games couldn't be reached" : `The saved games answered ${status}`);
    this.status = status;
  }
}

/** What the list of games needs to show a game without loading it. */
interface Summary {
  readonly warbandTypeId: string;
  readonly warbandName: string;
  readonly battlesPlayed: number;
}

interface Listing {
  readonly id: string;
  readonly summary: Partial<Summary>;
  readonly updatedAt: number;
}

interface SavedState {
  readonly version: number;
  readonly campaign: CampaignState;
}

const NOT_FOUND = 404;

/** Keeps the player's games on the site's Worker, which keeps them in the cloud. */
export class CloudGameLibrary implements GameLibrary {
  private readonly fetch: Fetch;

  constructor(fetch: Fetch) {
    this.fetch = fetch;
  }

  async list(): Promise<readonly SavedGame[]> {
    const { games } = (await this.ask(GAMES_ADDRESS, { method: "GET" }).then((response) => response.json())) as { games: Listing[] };
    return games.map(savedGameOf);
  }

  async create(state: CampaignState): Promise<string> {
    const response = await this.ask(GAMES_ADDRESS, { method: "POST", ...jsonBody(state) });
    return ((await response.json()) as { id: string }).id;
  }

  async load(id: string): Promise<CampaignState | null> {
    const response = await this.send(gameAddress(id), { method: "GET" });
    if (response.status === NOT_FOUND) return null;
    if (!response.ok) throw new GameLibraryError(response.status);
    const { state } = (await response.json()) as { state: Partial<SavedState> };
    return state.version === SAVE_VERSION && state.campaign ? state.campaign : null;
  }

  async save(id: string, state: CampaignState): Promise<void> {
    // Kept alive, so a save made just before the player leaves the page still arrives.
    await this.ask(gameAddress(id), { method: "PUT", keepalive: true, ...jsonBody(state) });
  }

  async remove(id: string): Promise<void> {
    await this.ask(gameAddress(id), { method: "DELETE" });
  }

  /** Sends a request; a refusal is an error. */
  private async ask(address: string, init: RequestInit): Promise<Response> {
    const response = await this.send(address, init);
    if (!response.ok) throw new GameLibraryError(response.status);
    return response;
  }

  private async send(address: string, init: RequestInit): Promise<Response> {
    try {
      return await this.fetch(address, { credentials: "same-origin", ...init });
    } catch {
      throw new GameLibraryError(null);
    }
  }
}

function gameAddress(id: string): string {
  return `${GAMES_ADDRESS}/${encodeURIComponent(id)}`;
}

function jsonBody(state: CampaignState): RequestInit {
  const summary: Summary = { warbandTypeId: state.warband.typeId, warbandName: state.warband.name, battlesPlayed: state.warband.battlesPlayed };
  const saved: SavedState = { version: SAVE_VERSION, campaign: state };
  return { headers: { "content-type": "application/json" }, body: JSON.stringify({ summary, state: saved }) };
}

function savedGameOf(listing: Listing): SavedGame {
  return {
    id: listing.id,
    warbandTypeId: listing.summary.warbandTypeId ?? "",
    warbandName: listing.summary.warbandName ?? "",
    battlesPlayed: listing.summary.battlesPlayed ?? 0,
    savedAt: listing.updatedAt,
  };
}
