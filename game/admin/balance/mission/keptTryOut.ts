import type { TryOut } from "./tryOut.ts";

const SETTING = "simulated-mission";

/** Where it is kept: short texts, each under a name. */
export interface KeptTexts {
  read(name: string): string | null;
  write(name: string, text: string): void;
}

/** Keeps what was tried last, so that it is there again once the content was changed and the page is opened anew. */
export class KeptTryOut {
  private readonly texts: KeptTexts;

  constructor(texts: KeptTexts) {
    this.texts = texts;
  }

  /** As much of it as can still be read: nothing before the first time. */
  load(): Partial<TryOut> {
    try {
      const kept: unknown = JSON.parse(this.texts.read(SETTING) ?? "{}");
      return typeof kept === "object" && kept !== null ? kept : {};
    } catch {
      return {};
    }
  }

  save(tryOut: TryOut): void {
    this.texts.write(SETTING, JSON.stringify(tryOut));
  }
}
