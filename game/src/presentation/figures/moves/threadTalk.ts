import type { RecordingThread } from "./moveCrew";
import type { MovesAsked, RecordedMoves } from "./recordedMove";
import { numbersOf } from "./recordedMove";

/** What a thread that records moves is asked, by a number that its answer bears too. */
export interface Asking {
  readonly id: number;
  readonly asked: MovesAsked;
}

/** What it answers: the moves, or why there are none. */
export type Answer = { readonly id: number; readonly moves: RecordedMoves } | { readonly id: number; readonly failure: string };

/** One end of what the page and a thread say to each other: the thread as the page sees it, or the page as the thread does. */
export interface TalkEnd {
  postMessage(message: unknown, handOver: Transferable[]): void;
  addEventListener(type: "message", heard: (event: MessageEvent) => void): void;
}

/** And of a thread that may break down, or never start. */
export interface ThreadEnd extends TalkEnd {
  addEventListener(type: "message" | "error", heard: (event: MessageEvent) => void): void;
}

/** A thread that records moves, as the page has it. `addressOf`: where the site serves a model. */
export class ThreadOfMoves implements RecordingThread {
  private readonly end: TalkEnd;
  private readonly addressOf: (model: string) => string;
  private readonly awaited = new Map<number, { readonly resolve: (moves: RecordedMoves) => void; readonly reject: (error: Error) => void }>();
  private asked = 0;
  private breakdown: Error | null = null;

  constructor(end: ThreadEnd, addressOf: (model: string) => string) {
    this.end = end;
    this.addressOf = addressOf;
    end.addEventListener("message", ({ data }: MessageEvent<Answer>) => this.hear(data));
    end.addEventListener("error", () => this.breakDown(new Error("A thread that records moves broke down")));
  }

  get isBroken(): boolean {
    return this.breakdown !== null;
  }

  record(asked: MovesAsked): Promise<RecordedMoves> {
    if (this.breakdown) return Promise.reject(this.breakdown);
    const id = this.asked++;
    const { model, lent } = asked;
    const found: MovesAsked = { ...asked, model: this.addressOf(model), lent: lent && { ...lent, model: this.addressOf(lent.model) } };
    return new Promise((resolve, reject) => {
      this.awaited.set(id, { resolve, reject });
      this.end.postMessage({ id, asked: found } satisfies Asking, []);
    });
  }

  private hear(answer: Answer): void {
    const waiting = this.awaited.get(answer.id);
    this.awaited.delete(answer.id);
    if ("moves" in answer) waiting?.resolve(answer.moves);
    else waiting?.reject(new Error(answer.failure));
  }

  private breakDown(error: Error): void {
    this.breakdown = error;
    for (const { reject } of this.awaited.values()) reject(error);
    this.awaited.clear();
  }
}

/** Has a thread answer the page with the moves it records. Their numbers are handed over, not copied. */
export function answerWith(page: TalkEnd, record: (asked: MovesAsked) => Promise<RecordedMoves>): void {
  const say = (answer: Answer, handOver: Transferable[] = []) => page.postMessage(answer, handOver);
  page.addEventListener("message", ({ data: { id, asked } }: MessageEvent<Asking>) => {
    record(asked).then(
      (moves) => say({ id, moves }, [...moves.values()].flatMap((move) => numbersOf(move).map(({ buffer }) => buffer as ArrayBuffer))),
      (error: unknown) => say({ id, failure: String(error) }),
    );
  });
}
