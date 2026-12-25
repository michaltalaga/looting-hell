import type { CampaignStep } from "../../../src/domain/chronicle";
import type { CampaignState } from "../../../src/domain/model/campaign";
import type { GameLibrary, SavedGame } from "../../../src/domain/ports/gameLibrary";
import { GamePlayedElsewhere } from "../../../src/domain/ports/gameLibrary";

/** Keeps games in memory, numbering them from one; each call can be made to fail. */
export class MemoryGameLibrary implements GameLibrary {
  readonly games = new Map<string, CampaignState>();
  readonly saves: { readonly id: string; readonly state: CampaignState; readonly steps: readonly number[] }[] = [];
  failing = false;
  /** Whether every game has been played on in another tab. */
  playedElsewhere = false;
  private readonly kept = new Map<string, readonly CampaignStep[]>();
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

  save(id: string, state: CampaignState, steps: readonly CampaignStep[]): Promise<void> {
    if (this.playedElsewhere) return Promise.reject(new GamePlayedElsewhere());
    return this.answer(() => {
      this.saves.push({ id, state, steps: steps.map(({ number }) => number) });
      this.kept.set(id, [...(this.kept.get(id) ?? []), ...steps]);
      this.keep(id, state);
    });
  }

  steps(id: string): Promise<readonly CampaignStep[]> {
    return this.answer(() => this.kept.get(id) ?? []);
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
