import type { CampaignStep } from "../../domain/chronicle";
import type { CampaignState } from "../../domain/model/campaign";
import type { GameLibrary, SavedGame } from "../../domain/ports/gameLibrary";
import { GamePlayedElsewhere } from "../../domain/ports/gameLibrary";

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
const CONFLICT = 409;
/** The most a browser sends once its page is gone, 64 KB, less some room. A larger save goes out as any request does. */
const KEPT_ALIVE_LIMIT = 60_000;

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
    const response = await this.ask(GAMES_ADDRESS, { method: "POST", ...jsonBody(saveOf(state)) });
    return ((await response.json()) as { id: string }).id;
  }

  async load(id: string): Promise<CampaignState | null> {
    const response = await this.send(gameAddress(id), { method: "GET" });
    if (response.status === NOT_FOUND) return null;
    if (!response.ok) throw new GameLibraryError(response.status);
    const { state } = (await response.json()) as { state: Partial<SavedState> };
    return state.version === SAVE_VERSION && state.campaign ? state.campaign : null;
  }

  async save(id: string, state: CampaignState, steps: readonly CampaignStep[]): Promise<void> {
    const sent = jsonBody({ ...saveOf(state), steps });
    // Kept alive, so a save made just before the player leaves the page still arrives.
    const response = await this.send(gameAddress(id), { method: "PUT", keepalive: sent.body.length < KEPT_ALIVE_LIMIT, ...sent });
    if (response.status === CONFLICT) throw new GamePlayedElsewhere();
    if (!response.ok) throw new GameLibraryError(response.status);
  }

  async steps(id: string): Promise<readonly CampaignStep[]> {
    const response = await this.ask(`${gameAddress(id)}/steps`, { method: "GET" });
    return ((await response.json()) as { steps: readonly CampaignStep[] }).steps;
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

/** The campaign as it is kept, with its summary for the list. */
function saveOf(campaign: CampaignState): { readonly summary: Summary; readonly state: SavedState } {
  const { typeId, name, battlesPlayed } = campaign.warband;
  return { summary: { warbandTypeId: typeId, warbandName: name, battlesPlayed }, state: { version: SAVE_VERSION, campaign } };
}

function jsonBody(body: unknown): { readonly headers: Record<string, string>; readonly body: string } {
  return { headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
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
