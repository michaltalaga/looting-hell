import type { CampaignState } from "../../../src/domain/model/campaign";
import type { GameLibrary, SavedGame } from "../../../src/domain/ports/gameLibrary";

/** Keeps games in memory, numbering them from one; each call can be made to fail. */
export class MemoryGameLibrary implements GameLibrary {
  readonly games = new Map<string, CampaignState>();
  readonly saves: { readonly id: string; readonly state: CampaignState }[] = [];
  failing = false;
  private serial = 0;
  private clock = 0;
  private readonly savedAt = new Map<string, number>();

  list(): Promise<readonly SavedGame[]> {
    return this.answer(() =>
      [...this.games]
        .map(([id, state]) => ({ id, warbandTypeId: state.warband.typeId, warbandName: state.warband.name, battlesPlayed: state.warband.battlesPlayed, savedAt: this.savedAt.get(id) ?? 0 }))
        .sort((a, b) => b.savedAt - a.savedAt)
    );
  }

  create(state: CampaignState): Promise<string> {
    return this.answer(() => {
      const id = `game-${++this.serial}`;
      this.keep(id, state);
      return id;
    });
  }

  load(id: string): Promise<CampaignState | null> {
    return this.answer(() => this.games.get(id) ?? null);
  }

  save(id: string, state: CampaignState): Promise<void> {
    return this.answer(() => {
      this.saves.push({ id, state });
      this.keep(id, state);
    });
  }

  remove(id: string): Promise<void> {
    return this.answer(() => {
      this.games.delete(id);
    });
  }

  private keep(id: string, state: CampaignState): void {
    this.games.set(id, state);
    this.savedAt.set(id, ++this.clock);
  }

  private answer<T>(work: () => T): Promise<T> {
    return this.failing ? Promise.reject(new Error("unreachable")) : Promise.resolve(work());
  }
}
