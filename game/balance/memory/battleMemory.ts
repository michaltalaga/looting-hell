import type { BattleReport } from "../../src/domain/contracts/battleReport.ts";

/** A battle that has been fought: what came of it, and where the dice stood once it was over. */
export interface Fought {
  readonly report: BattleReport;
  readonly dice: number;
}

/** Remembers battles, each by a name that says all that it came of. Whoever fights beside others shares it with them. */
export interface BattleMemory {
  recall(name: string): Promise<Fought | null>;
  keep(name: string, fought: Fought): Promise<void>;
}
