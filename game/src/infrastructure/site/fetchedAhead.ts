import type { CampHeadStart } from "../../domain/ports/campHeadStart";

/** How many files are fetched at a time: few, so that whatever the player asks for meanwhile comes first. */
const AT_A_TIME = 4;

/** Fetches what a camp is made of ahead, so that the browser has it by the time the camp is opened. */
export class FetchedAhead implements CampHeadStart {
  private readonly filesOf: (warbandTypeId: string) => readonly string[];
  private readonly fetchQuietly: (address: string) => Promise<unknown>;

  /** `filesOf`: the addresses of what a warband's camp needs; `fetchQuietly`: fetches one to the end, after anything more urgent. */
  constructor(filesOf: (warbandTypeId: string) => readonly string[], fetchQuietly: (address: string) => Promise<unknown>) {
    this.filesOf = filesOf;
    this.fetchQuietly = fetchQuietly;
  }

  begin(warbandTypeId: string): void {
    const waiting = [...this.filesOf(warbandTypeId)];
    const fetchNext = async (): Promise<void> => {
      for (let file = waiting.shift(); file !== undefined; file = waiting.shift()) {
        // One that can't be had now is asked for again by the camp.
        await this.fetchQuietly(file).catch(() => undefined);
      }
    };
    for (let line = 0; line < AT_A_TIME; line += 1) void fetchNext();
  }
}
