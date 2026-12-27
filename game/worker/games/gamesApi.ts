// What a player's games Durable Object answers: the game's own calls under /api/games, and the Worker's calls that move a
// whole game from one player to another (a guest's to their account when they sign in) or forget every one.
import type { GameStep, GameWrite, MoveResult, MovingGame, SavedGames, SaveResult } from "./savedGames.ts";

/** Where the game lists, creates, loads, saves and deletes the player's games. */
export const GAMES_PATH = "/api/games";
/** What a game's address ends with for its steps, such as /api/games/<id>/steps. */
const STEPS_PATH = "/steps";
/** Followed by a game's id, where the Worker reads a game whole from one player's object and puts it in another's. The Worker never forwards a browser's request here. */
export const WHOLE_GAMES_PATH = "/internal/games/whole/";
/** Where the Worker has a player's object forget every game. The Worker never forwards a browser's request here. */
export const FORGET_ALL_PATH = "/internal/games/forget-all";

/** Says how many seconds after this request the player's games are forgotten, unless another one comes: a guest's, whom nobody can find again once their cookie is gone. The Worker alone sets it. */
export const FORGET_AFTER_HEADER = "x-forget-games-after";

/** The largest save the store takes: a campaign's state is a few kilobytes, a step with a battle in it some 50, of a hundred fighters a megabyte, and a save holds every step since the last that arrived. */
export const MAX_GAME_BYTES = 4 * 1024 * 1024;
/** The largest summary: a few words and numbers for the list, and a line for each of the band, of whom there may be any number. */
export const MAX_SUMMARY_BYTES = 32 * 1024;

const STATUS = { ok: 200, created: 201, noContent: 204, badRequest: 400, notFound: 404, notAllowed: 405, conflict: 409, tooLarge: 413 } as const;
const GAME_ID = /^[0-9a-f-]{36}$/;
const MOVE_STATUS: Readonly<Record<MoveResult, number>> = { kept: STATUS.noContent, full: STATUS.conflict };
const SAVE_STATUS: Readonly<Record<SaveResult, number>> = { saved: STATUS.noContent, missing: STATUS.notFound, conflict: STATUS.conflict };

/** Whether the game's own API answers this path. */
export function isGamesPath(pathname: string): boolean {
  return pathname === GAMES_PATH || pathname.startsWith(`${GAMES_PATH}/`);
}

/** Answers one request to a player's games object. */
export async function answerGames(request: Request, games: SavedGames): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === FORGET_ALL_PATH && request.method === "POST") {
    games.removeAll();
    return status(STATUS.noContent);
  }
  if (pathname.startsWith(WHOLE_GAMES_PATH)) return answerWhole(request, games, pathname.slice(WHOLE_GAMES_PATH.length));
  if (pathname === GAMES_PATH) return answerList(request, games);
  const ofSteps = pathname.endsWith(STEPS_PATH);
  const id = pathname.slice(GAMES_PATH.length + 1, ofSteps ? -STEPS_PATH.length : undefined);
  if (!pathname.startsWith(`${GAMES_PATH}/`) || !GAME_ID.test(id)) return status(STATUS.notFound);
  return ofSteps ? answerSteps(request, games, id) : answerOne(request, games, id);
}

/** Hands a whole game over, or keeps one handed over. */
async function answerWhole(request: Request, games: SavedGames, id: string): Promise<Response> {
  if (request.method === "PUT") return status(MOVE_STATUS[games.putWhole((await request.json()) as MovingGame)]);
  if (request.method !== "GET") return status(STATUS.notAllowed);
  const game = games.whole(id);
  return game === null ? status(STATUS.notFound) : json(game);
}

async function answerList(request: Request, games: SavedGames): Promise<Response> {
  if (request.method === "GET") return json({ games: games.list() });
  if (request.method !== "POST") return status(STATUS.notAllowed);
  const write = await readWrite(request);
  if (write instanceof Response) return write;
  const created = games.create(write);
  return created === null ? status(STATUS.conflict) : json(created, STATUS.created);
}

async function answerOne(request: Request, games: SavedGames, id: string): Promise<Response> {
  switch (request.method) {
    case "GET": {
      const game = games.load(id);
      return game === null ? status(STATUS.notFound) : json(game);
    }
    case "PUT": {
      const write = await readWrite(request);
      if (write instanceof Response) return write;
      return status(SAVE_STATUS[games.save(id, write)]);
    }
    case "DELETE":
      return status(games.remove(id) ? STATUS.noContent : STATUS.notFound);
    default:
      return status(STATUS.notAllowed);
  }
}

function answerSteps(request: Request, games: SavedGames, id: string): Response {
  if (request.method !== "GET") return status(STATUS.notAllowed);
  return games.load(id) === null ? status(STATUS.notFound) : json({ steps: games.steps(id) });
}

/** The summary, state and steps a request sends, or the response refusing it. */
async function readWrite(request: Request): Promise<GameWrite | Response> {
  const text = await readUpTo(MAX_GAME_BYTES, request);
  if (text === null) return status(STATUS.tooLarge);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return status(STATUS.badRequest);
  }
  if (!isRecord(body) || !isRecord(body["summary"]) || body["state"] === undefined) return status(STATUS.badRequest);
  if (JSON.stringify(body["summary"]).length > MAX_SUMMARY_BYTES) return status(STATUS.tooLarge);
  const steps = body["steps"] ?? [];
  if (!Array.isArray(steps) || !steps.every(isStep)) return status(STATUS.badRequest);
  return { summary: body["summary"], state: body["state"], steps };
}

/** The request's body, or null as soon as it proves larger than allowed: the rest is never read. */
async function readUpTo(most: number, request: Request): Promise<string | null> {
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  for await (const chunk of request.body ?? []) {
    bytes += chunk.length;
    if (bytes > most) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

function isStep(value: unknown): value is GameStep {
  return isRecord(value) && typeof value["number"] === "number" && Number.isInteger(value["number"]) && value["number"] > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function json(body: unknown, code: number = STATUS.ok): Response {
  return new Response(JSON.stringify(body), { status: code, headers: { "content-type": "application/json" } });
}

function status(code: number): Response {
  return new Response(null, { status: code });
}
