// What a player's games Durable Object answers: the game's own calls under /api/games, and the Worker's calls
// that move every game from one player to another (a guest's games to their account when they sign in).
import type { GameWrite, SavedGames, StoredGame } from "./savedGames.ts";

/** Where the game lists, creates, loads, saves and deletes the player's games. */
export const GAMES_PATH = "/api/games";
/** Where the Worker takes every game out of a player's object. The Worker never forwards a browser's request here. */
export const TAKE_ALL_PATH = "/internal/games/take-all";
/** Where the Worker puts games taken from another player's object. */
export const PUT_ALL_PATH = "/internal/games/put-all";

/** The largest saved game the store takes. A campaign's state is a few kilobytes. */
export const MAX_GAME_BYTES = 256 * 1024;
/** The largest summary: a few words and numbers for the list. */
export const MAX_SUMMARY_BYTES = 2 * 1024;

const STATUS = { ok: 200, created: 201, noContent: 204, badRequest: 400, notFound: 404, notAllowed: 405, conflict: 409, tooLarge: 413 } as const;
const GAME_ID = /^[0-9a-f-]{36}$/;

/** Whether the game's own API answers this path. */
export function isGamesPath(pathname: string): boolean {
  return pathname === GAMES_PATH || pathname.startsWith(`${GAMES_PATH}/`);
}

/** Answers one request to a player's games object. */
export async function answerGames(request: Request, games: SavedGames): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === TAKE_ALL_PATH && request.method === "POST") return json(games.takeAll());
  if (pathname === PUT_ALL_PATH && request.method === "POST") {
    games.putAll((await request.json()) as StoredGame[]);
    return new Response(null, { status: STATUS.noContent });
  }
  if (pathname === GAMES_PATH) return answerList(request, games);
  const id = pathname.slice(GAMES_PATH.length + 1);
  if (!pathname.startsWith(`${GAMES_PATH}/`) || !GAME_ID.test(id)) return status(STATUS.notFound);
  return answerOne(request, games, id);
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
      return status(games.save(id, write) ? STATUS.noContent : STATUS.notFound);
    }
    case "DELETE":
      return status(games.remove(id) ? STATUS.noContent : STATUS.notFound);
    default:
      return status(STATUS.notAllowed);
  }
}

/** The summary and state a request sends, or the response refusing it. */
async function readWrite(request: Request): Promise<GameWrite | Response> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_GAME_BYTES) return status(STATUS.tooLarge);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return status(STATUS.badRequest);
  }
  if (!isRecord(body) || !isRecord(body["summary"]) || body["state"] === undefined) return status(STATUS.badRequest);
  if (JSON.stringify(body["summary"]).length > MAX_SUMMARY_BYTES) return status(STATUS.tooLarge);
  return { summary: body["summary"], state: body["state"] };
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
