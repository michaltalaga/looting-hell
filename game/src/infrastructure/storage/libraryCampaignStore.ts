import type { CampaignStep } from "../../domain/chronicle";
import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignStore } from "../../domain/ports/campaignStore";
import type { GameLibrary } from "../../domain/ports/gameLibrary";
import { GamePlayedElsewhere } from "../../domain/ports/gameLibrary";

/** What the page does about a save that didn't go through. */
export interface SaveTroubles {
  /** It failed; the next save sends what it held as well. */
  readonly onFailure: (error: unknown) => void;
  /** The game has been played on elsewhere, so nothing more is saved from here. */
  readonly onPlayedElsewhere: () => void;
}

/**
 * Keeps the campaign being played as one game in the player's library. Saves go out one at a time, each with the
 * campaign as it is then, whole, and every step made since the last one that went through. A page that is left waits for
 * nothing, so what then still waits its turn goes out at once (`leave`).
 */
export class LibraryCampaignStore implements CampaignStore {
  private readonly library: GameLibrary;
  private readonly gameId: string;
  private readonly troubles: SaveTroubles;
  private current: CampaignState;
  private unsaved: readonly CampaignStep[] = [];
  private sending: Promise<void> | null = null;
  /** The number of the last step on its way or through. */
  private lastSent = 0;
  private stopped = false;

  /** Starts from the game as it was loaded. */
  constructor(library: GameLibrary, gameId: string, loaded: CampaignState, troubles: SaveTroubles) {
    this.library = library;
    this.gameId = gameId;
    this.current = loaded;
    this.troubles = troubles;
  }

  load(): CampaignState {
    return this.current;
  }

  save(state: CampaignState, step: CampaignStep): void {
    this.current = state;
    this.unsaved = [...this.unsaved, step];
    if (!this.stopped) this.sending ??= this.sendUnsaved();
  }

  /** To be called as the page is left: sends what hasn't been sent, or didn't go through, beside a save still on its way. */
  leave(): void {
    if (!this.stopped && this.unsaved.some(({ number }) => number > this.lastSent)) void this.send(this.current, this.unsaved);
  }

  /** Those the library has, then any that haven't gone through to it. */
  async steps(): Promise<readonly CampaignStep[]> {
    await this.settled();
    const kept = await this.library.steps(this.gameId);
    const last = kept.at(-1)?.number ?? 0;
    return [...kept, ...this.unsaved.filter(({ number }) => number > last)];
  }

  /** Resolves once every save made so far has been sent. */
  async settled(): Promise<void> {
    await this.sending;
  }

  private async sendUnsaved(): Promise<void> {
    let through = true;
    while (through && this.unsaved.length > 0) through = await this.send(this.current, this.unsaved);
    this.sending = null;
  }

  /** Sends the campaign with these steps; whether it went through. */
  private async send(state: CampaignState, steps: readonly CampaignStep[]): Promise<boolean> {
    const throughBefore = this.lastSent;
    this.lastSent = steps.at(-1)?.number ?? throughBefore;
    try {
      await this.library.save(this.gameId, state, steps);
      this.unsaved = this.unsaved.filter((step) => !steps.includes(step));
      return true;
    } catch (error) {
      this.lastSent = throughBefore;
      if (error instanceof GamePlayedElsewhere) {
        this.stopped = true;
        this.troubles.onPlayedElsewhere();
      } else this.troubles.onFailure(error);
      return false;
    }
  }
}
