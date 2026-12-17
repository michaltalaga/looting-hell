import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignStore } from "../../domain/ports/campaignStore";
import type { GameLibrary } from "../../domain/ports/gameLibrary";

/**
 * Keeps the campaign being played as one game in the player's library. Saves go out one at a time, and
 * only the latest of those made while one was on its way is sent, since each holds the whole campaign.
 */
export class LibraryCampaignStore implements CampaignStore {
  private readonly library: GameLibrary;
  private readonly gameId: string;
  private readonly onFailure: (error: unknown) => void;
  private current: CampaignState;
  private waiting: CampaignState | null = null;
  private sending: Promise<void> | null = null;

  /** Starts from the game as it was loaded; a save that fails is reported and the next one sends the whole campaign again. */
  constructor(library: GameLibrary, gameId: string, loaded: CampaignState, onFailure: (error: unknown) => void) {
    this.library = library;
    this.gameId = gameId;
    this.current = loaded;
    this.onFailure = onFailure;
  }

  load(): CampaignState {
    return this.current;
  }

  save(state: CampaignState): void {
    this.current = state;
    this.waiting = state;
    this.sending ??= this.sendWaiting();
  }

  /** Resolves once every save made so far has been sent. */
  async settled(): Promise<void> {
    await this.sending;
  }

  private async sendWaiting(): Promise<void> {
    for (let state = this.waiting; state !== null; state = this.waiting) {
      this.waiting = null;
      try {
        await this.library.save(this.gameId, state);
      } catch (error) {
        this.onFailure(error);
      }
    }
    this.sending = null;
  }
}
