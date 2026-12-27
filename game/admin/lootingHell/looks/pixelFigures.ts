import type { Json } from "../../editor/json.ts";
import { madeState } from "../../editor/madeFiles.ts";
import type { MadeFiles, MakeResult } from "../../editor/madeFiles.ts";
import { outfitJson } from "../wardrobe/outfit.ts";
import type { Outfit } from "../wardrobe/outfit.ts";

/** A manner that dressed figures are sculpted for pixel art in: what the server's maker of such models calls them, and where the game's own are, by the figures' ids. */
export interface PixelManner {
  readonly drafts: string;
  readonly inGame: string;
}
/** As the game's pixel looks draw everybody. */
export const FOR_BATTLE: PixelManner = { drafts: "pixel-drafts", inGame: "/models/trial/dressed/sculpted" };
/** Clearer from near, as some are sculpted once more. */
export const CLEAR: PixelManner = { drafts: "clear-drafts", inGame: "/models/trial/dressed/clear" };
/** The note of what each of the game's own was made from, the same for a figure in every manner, as they are made together. */
export const IN_GAME_MADE_FROM = `${FOR_BATTLE.inGame}/made.json`;
/** A model takes seconds, a clearer one some twenty. When one takes longer than this, in milliseconds, what the tool says tells why, such as that it is being downloaded. */
const USUAL_MS = 40_000;

/** How the model of a figure for pixel art stands. */
export interface PixelModel {
  /** The newest one there is, which shows the figure as it was before while a new one is being made; null while it never had one. */
  readonly model: string | null;
  /** Said while the figure's model is being made as it is now. */
  readonly making?: string;
  /** Why it couldn't be made. */
  readonly failed?: string;
}

/** The models of dressed figures for pixel art, each sculpted whole for what the figure has on, so that one dressed otherwise needs another. */
export interface PixelFigures {
  /** The folder of what they hold, made in the same manner. */
  readonly held: string;
  /** The model of the figure of this id as it is dressed now. One that isn't there yet is made, and those who listen are told once it is. */
  modelOf(figureId: string, outfit: Outfit): PixelModel;
  onChange(listener: () => void): () => void;
}

/** A model to be made: the name it is kept under, and what it is made from. */
interface Wanted {
  readonly draft: string;
  readonly from: Json;
}

/**
 * Takes the game's own model while it shows the figure as it is, else one made here: a draft, kept by what it was made
 * from, so that what was tried on once shows at once the next time. One is made at a time, and only what a figure has
 * on by then, not all it was tried in meanwhile.
 */
export class MadePixelFigures implements PixelFigures {
  private readonly manner: PixelManner;
  private readonly files: MadeFiles;
  private readonly inGame: ReadonlyMap<string, Json>;
  readonly held: string;
  private readonly now: () => number;
  private drafts: Map<string, Json> = new Map();
  /** The model each figure was last shown as. */
  private readonly last = new Map<string, string>();
  /** What is to be made next for each figure. */
  private readonly wanted = new Map<string, Wanted>();
  private making: { readonly draft: string; readonly since: number; line: string } | null = null;
  private readonly failures = new Map<string, string>();
  private readonly listeners = new Set<() => void>();

  /** `inGame` says what each of the game's own models was made from. */
  constructor(manner: PixelManner, files: MadeFiles, inGame: ReadonlyMap<string, Json>, now: () => number = () => Date.now()) {
    this.manner = manner;
    this.files = files;
    this.inGame = inGame;
    this.held = `${manner.inGame}/held/`;
    this.now = now;
  }

  /** Reads which drafts were made before the page was opened. */
  async read(): Promise<void> {
    this.drafts = new Map(await this.files.madeFrom(this.manner.drafts));
  }

  modelOf(figureId: string, outfit: Outfit): PixelModel {
    const from = outfitJson(outfit);
    const draft = nameOf(JSON.stringify(from));
    const model = this.madeFor(figureId, draft, from);
    if (model) {
      this.last.set(figureId, model);
      this.wanted.delete(figureId);
      return { model };
    }
    const before = this.last.get(figureId) ?? (this.inGame.has(figureId) ? this.modelInGame(figureId) : null);
    const failed = this.failures.get(draft);
    if (failed !== undefined) return { model: before, failed };
    this.want(figureId, { draft, from });
    return { model: before, making: this.told(draft) };
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private modelInGame(figureId: string): string {
    return `${this.manner.inGame}/${figureId}.glb`;
  }

  private madeFor(figureId: string, draft: string, from: Json): string | null {
    if (madeState(from, this.inGame.get(figureId)) === "current") return this.modelInGame(figureId);
    return madeState(from, this.drafts.get(draft)) === "current" ? this.files.fileUrl(this.manner.drafts, draft) : null;
  }

  private want(figureId: string, wanted: Wanted): void {
    if (this.making?.draft === wanted.draft) this.wanted.delete(figureId);
    else this.wanted.set(figureId, wanted);
    void this.makeNext();
  }

  private async makeNext(): Promise<void> {
    const next = this.wanted.entries().next().value;
    if (this.making || !next) return;
    const [figureId, { draft, from }] = next;
    this.wanted.delete(figureId);
    const making = (this.making = { draft, since: this.now(), line: "" });
    const result = await this.make(draft, from, (line) => {
      making.line = line;
      if (this.told(draft)) this.tell();
    });
    if ("made" in result) this.drafts.set(draft, from);
    else this.failures.set(draft, result.failed);
    this.making = null;
    this.tell();
    void this.makeNext();
  }

  private async make(draft: string, from: Json, onLine: (line: string) => void): Promise<MakeResult> {
    try {
      return await this.files.make(this.manner.drafts, draft, from, onLine);
    } catch (error) {
      return { failed: error instanceof Error ? error.message : String(error) };
    }
  }

  /** What the tool said last of a draft that takes longer than usual; nothing of any other. */
  private told(draft: string): string {
    return this.making?.draft === draft && this.now() - this.making.since > USUAL_MS ? this.making.line : "";
  }

  private tell(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

/** The models for pixel art in each manner, under what the game's looks call the figures they draw from them (`FigureSet`). */
export type PixelModels<T extends PixelFigures = PixelFigures> = Readonly<Record<"pixel" | "clear", T>>;

export const madePixelModels = (files: MadeFiles, inGame: ReadonlyMap<string, Json>): PixelModels<MadePixelFigures> => ({ pixel: new MadePixelFigures(FOR_BATTLE, files, inGame), clear: new MadePixelFigures(CLEAR, files, inGame) });

const HASH_START = 0xcbf29ce484222325n;
const HASH_PRIME = 0x100000001b3n;
const HASH_BITS = 64;

/** A short name for these words that a file may have, the same for the same words (FNV-1a). Should two ever share one, the note of what a draft was made from tells them apart. */
function nameOf(words: string): string {
  let hash = HASH_START;
  for (let at = 0; at < words.length; at++) hash = BigInt.asUintN(HASH_BITS, (hash ^ BigInt(words.charCodeAt(at))) * HASH_PRIME);
  return hash.toString(36);
}
