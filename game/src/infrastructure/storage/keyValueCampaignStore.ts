import type { CampaignState } from "../../domain/model/campaign";
import type { CampaignStore } from "../../domain/ports/campaignStore";

/** The part of the browser's Storage this store needs, so tests can pass a plain object. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Bumped whenever the saved shape changes; older saves are then ignored. */
export const SAVE_VERSION = 1;

interface SavedCampaign {
  readonly version: number;
  readonly state: CampaignState;
}

/** Keeps the campaign as JSON under one key, such as in the browser's local storage. */
export class KeyValueCampaignStore implements CampaignStore {
  private readonly storage: KeyValueStorage;
  private readonly key: string;

  constructor(storage: KeyValueStorage, key: string) {
    this.storage = storage;
    this.key = key;
  }

  load(): CampaignState | null {
    const raw = this.storage.getItem(this.key);
    if (raw === null) return null;
    try {
      const saved = JSON.parse(raw) as Partial<SavedCampaign>;
      return saved.version === SAVE_VERSION && saved.state ? saved.state : null;
    } catch {
      return null;
    }
  }

  save(state: CampaignState): void {
    const saved: SavedCampaign = { version: SAVE_VERSION, state };
    this.storage.setItem(this.key, JSON.stringify(saved));
  }

  clear(): void {
    this.storage.removeItem(this.key);
  }
}
