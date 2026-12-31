// The logs of all players' battles, each a file of lines in one bucket, written while it is fought
// (src/infrastructure/battleLogs). This only takes them in: they are read through Cloudflare's API (npm run battles). It
// knows nothing of battles, and isn't told whose they are.
import { isFromOwnPages } from "../requests/isFromOwnPages.ts";
import { readUpTo } from "../requests/readUpTo.ts";

/** Followed by a log's name, where the game sends its lines. */
const BATTLES_PATH = "/api/battles/";
/** Which line of the log the first one sent is, counted from one. */
const FROM = "from";
/** When the battle began, so that the bucket lists them in order, and a random id. */
const LOG_NAME = /^\d{8}T\d{6}Z-[0-9a-f-]{36}$/;
/** The largest log: an ordinary battle's has some 150 KB. */
export const MAX_LOG_BYTES = 4 * 1024 * 1024;
/** How often lines are put in anew when others of the same log came in meanwhile, as when a page is left. */
const TRIES = 3;

const STATUS = { noContent: 204, badRequest: 400, forbidden: 403, notFound: 404, notAllowed: 405, conflict: 409, tooLarge: 413, tryAgain: 503 } as const;

/** The bucket binding: the part of Cloudflare's R2 type that the Worker uses. `put` answers null where the condition doesn't hold. */
export interface BattleBucket {
  get(name: string): Promise<{ readonly etag: string; text(): Promise<string> } | null>;
  put(name: string, text: string, options: { readonly onlyIf: { readonly etagMatches: string } | { readonly etagDoesNotMatch: string } }): Promise<object | null>;
}

export const isBattlesPath = (pathname: string): boolean => pathname.startsWith(BATTLES_PATH);

/** The file a log is kept in, by its name. */
const fileOf = (name: string): string => `${name}.jsonl`;

/** Takes in more lines of a battle's log. */
export async function answerBattlesRequest(request: Request, bucket: BattleBucket): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  const name = pathname.slice(BATTLES_PATH.length);
  if (!LOG_NAME.test(name)) return status(STATUS.notFound);
  if (request.method !== "POST") return status(STATUS.notAllowed);
  if (!isFromOwnPages(request)) return status(STATUS.forbidden);
  const from = Number(searchParams.get(FROM));
  const sent = await readUpTo(MAX_LOG_BYTES, request);
  if (sent === null) return status(STATUS.tooLarge);
  const lines = linesOf(sent);
  if (!Number.isInteger(from) || from < 1 || lines.length === 0 || !lines.every(isRecord)) return status(STATUS.badRequest);
  return status(await add(lines, from, fileOf(name), bucket));
}

/** Adds these lines to a log but for those it has already, and says how that went. */
async function add(lines: readonly string[], from: number, file: string, bucket: BattleBucket): Promise<number> {
  for (let tried = 0; tried < TRIES; tried += 1) {
    const kept = await bucket.get(file);
    const log = kept ? await kept.text() : "";
    const missing = linesOf(log).length + 1;
    if (from > missing) return STATUS.conflict;
    const added = lines.slice(missing - from);
    if (added.length === 0) return STATUS.noContent;
    const text = `${log}${added.join("\n")}\n`;
    if (text.length > MAX_LOG_BYTES) return STATUS.tooLarge;
    if (await bucket.put(file, text, { onlyIf: kept ? { etagMatches: kept.etag } : { etagDoesNotMatch: "*" } })) return STATUS.noContent;
  }
  return STATUS.tryAgain;
}

/** Every line ends with a new one. */
const linesOf = (text: string): readonly string[] => text.split("\n").filter((line) => line !== "");

function isRecord(line: string): boolean {
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === "object" && value !== null && !Array.isArray(value);
  } catch {
    return false;
  }
}

const status = (code: number): Response => new Response(null, { status: code });
