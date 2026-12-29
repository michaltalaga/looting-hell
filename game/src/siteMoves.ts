import THREAD from "virtual:recording-thread";
import { KeptMoves } from "./presentation/figures/moves/keptMoves";
import { MoveCrew } from "./presentation/figures/moves/moveCrew";
import { ThreadOfMoves } from "./presentation/figures/moves/threadTalk";
import { servedAt } from "./siteFiles";

/** More threads would get in each other's way over what each has to read first: the engine, and the models it is given. */
const MOST_THREADS = 4;

/** A thread's own address is another than the page's, so a model's is given it in full. */
const inFull = (model: string): string => new URL(servedAt(model), window.location.href).href;
const recordingThread = () => new ThreadOfMoves(new Worker(THREAD, { type: "module" }), inFull);

/** How everybody moves, recorded once for as long as the page is open: the camp, the battles and what follows them show the same people. One thread is left for the page itself. */
export const siteMoves = new KeptMoves(new MoveCrew(recordingThread, Math.max(1, Math.min(MOST_THREADS, window.navigator.hardwareConcurrency - 1))));
