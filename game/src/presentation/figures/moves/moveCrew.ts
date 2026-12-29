import type { MoveOrder, MoveRecorders } from "./keptMoves";
import type { MovesAsked, RecordedMoves } from "./recordedMove";

/** A thread beside the page that records moves, one order after another. */
export interface RecordingThread {
  /** Whether it will never record anything again. */
  readonly isBroken: boolean;
  record(asked: MovesAsked): Promise<RecordedMoves>;
}

interface Worker {
  readonly thread: RecordingThread;
  /** The models it has read already. */
  readonly knows: Set<string>;
  isBusy: boolean;
}

interface Waiting {
  readonly order: MoveOrder;
  readonly begin: (worker: Worker) => void;
}

/**
 * Shares the recording of moves out among a few threads, started as they are first needed. What a picture waits for goes
 * first, and each body to a thread that has read its model, as long as there is something for the others to do.
 */
export class MoveCrew implements MoveRecorders {
  private readonly start: () => RecordingThread;
  private readonly most: number;
  private workers: readonly Worker[] = [];
  private waiting: readonly Waiting[] = [];

  /** `start` starts one more thread; there are never more than `most`. */
  constructor(start: () => RecordingThread, most: number) {
    this.start = start;
    this.most = most;
  }

  record(order: MoveOrder): Promise<RecordedMoves> {
    return new Promise((resolve, reject) => {
      const begin = (worker: Worker) => {
        worker.isBusy = true;
        worker.knows.add(order.asked.model);
        worker.thread.record(order.asked).then(resolve, reject).finally(() => {
          worker.isBusy = false;
          // Another is started in its place, once there is something for it to do.
          if (worker.thread.isBroken) this.workers = this.workers.filter((each) => each !== worker);
          this.goOn();
        });
      };
      this.waiting = [...this.waiting, { order, begin }];
      // Orders given together are shared out together.
      queueMicrotask(() => this.goOn());
    });
  }

  private goOn(): void {
    while (this.waiting.length > 0) {
      const worker = this.workers.find(({ isBusy }) => !isBusy) ?? this.oneMore();
      if (!worker) return;
      const next = this.nextFor(worker);
      this.waiting = this.waiting.filter((each) => each !== next);
      next.begin(worker);
    }
  }

  private oneMore(): Worker | null {
    if (this.workers.length >= this.most) return null;
    const worker = { thread: this.start(), knows: new Set<string>(), isBusy: false };
    this.workers = [...this.workers, worker];
    return worker;
  }

  private nextFor(worker: Worker): Waiting {
    const awaited = this.waiting.filter(({ order }) => order.isAwaited);
    const pressing = awaited.length > 0 ? awaited : this.waiting;
    const known = pressing.find(({ order }) => worker.knows.has(order.asked.model));
    const nobodys = pressing.find(({ order }) => !this.workers.some(({ knows }) => knows.has(order.asked.model)));
    return (known ?? nobodys ?? pressing[0]) as Waiting;
  }
}
