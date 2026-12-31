// Whose games a request reaches. A signed-in player's games belong to their account; anyone else plays as a
// guest, known by a random id in a cookie that the first new game sets. When a guest signs in, their games
// move to their account and the cookie goes; an account that is deleted takes its games with it.
import { isFromOwnPages } from "../requests/isFromOwnPages.ts";
import { FORGET_AFTER_HEADER, FORGET_ALL_PATH, GAMES_PATH, isGamesPath, WHOLE_GAMES_PATH } from "./gamesApi.ts";

/** The guest's id. It reaches only the games API. */
export const GUEST_COOKIE = "lh_guest";
/** How long a guest's cookie, and with it their games, lasts since their last visit: the longest a browser keeps one, 400 days. */
export const GUEST_COOKIE_SECONDS = 400 * 24 * 60 * 60;
const GUEST_ID = /^[0-9a-f-]{36}$/;
const FORBIDDEN = 403;
const NOT_FOUND = 404;
/** The origin of the Worker's own calls to a player's object, which look only at the path. */
const OBJECT_ORIGIN = "https://games.internal";

/** The games Durable Object binding: the part of Cloudflare's type that the Worker uses. */
export interface GamesNamespace {
  getByName(name: string): { fetch(request: Request): Promise<Response> };
}

export interface GamesRoute {
  /** The id of the account signed in with the request's cookies, or null. */
  readonly signedInId: (request: Request) => Promise<string | null>;
  readonly games: GamesNamespace;
  /** A new guest's id: random, so nobody can guess another's. */
  readonly newGuestId: () => string;
}

/** Answers a request to the games API from the player's own games object. */
export async function answerGamesRequest(request: Request, route: GamesRoute): Promise<Response> {
  const url = new URL(request.url);
  if (!isGamesPath(url.pathname)) return new Response(null, { status: NOT_FOUND });
  if (request.method !== "GET" && !isFromOwnPages(request)) return new Response("Change games from the game's own pages.", { status: FORBIDDEN });
  const accountId = await route.signedInId(request);
  const guestId = guestIdOf(request);
  const cookies: string[] = [];
  if (accountId !== null && guestId !== null) {
    // The cookie stays while any game is still the guest's: the next request tries to move it again.
    if (await movedAllGames(route.games, guestKey(guestId), accountKey(accountId))) cookies.push(guestCookie("", url, 0));
  }
  let player = accountId !== null ? accountKey(accountId) : guestId !== null ? guestKey(guestId) : null;
  if (accountId === null && guestId !== null) cookies.push(guestCookie(guestId, url, GUEST_COOKIE_SECONDS));
  if (player === null) {
    if (request.method === "GET" && url.pathname === GAMES_PATH) return Response.json({ games: [] });
    if (request.method !== "POST") return new Response(null, { status: NOT_FOUND });
    const newId = route.newGuestId();
    player = guestKey(newId);
    cookies.push(guestCookie(newId, url, GUEST_COOKIE_SECONDS));
  }
  return withCookies(await route.games.getByName(player).fetch(keptAsLongAs(accountId === null ? GUEST_COOKIE_SECONDS : null, request)), cookies);
}

/** Forgets every game of an account, before the account itself goes. */
export async function forgetGamesOfAccount(games: GamesNamespace, accountId: string): Promise<void> {
  const answer = await callObject(games, accountKey(accountId), "POST", FORGET_ALL_PATH);
  if (!answer.ok) throw new Error(`The account's games couldn't be deleted (${answer.status})`);
}

/**
 * Moves every game from one player's object to another's, each deleted from the first only once the other keeps it, so none is
 * ever in neither. False when a game couldn't be moved.
 */
async function movedAllGames(games: GamesNamespace, from: string, to: string): Promise<boolean> {
  try {
    const listed = await callObject(games, from, "GET", GAMES_PATH);
    if (!listed.ok) return false;
    const { games: listings } = (await listed.json()) as { games: { id: string }[] };
    for (const { id } of listings) if (!(await movedGame(games, id, from, to))) return false;
    return true;
  } catch {
    return false;
  }
}

async function movedGame(games: GamesNamespace, id: string, from: string, to: string): Promise<boolean> {
  const game = await callObject(games, from, "GET", `${WHOLE_GAMES_PATH}${id}`);
  // Another request of the same player's has moved it meanwhile.
  if (game.status === NOT_FOUND) return true;
  if (!game.ok) return false;
  const kept = await callObject(games, to, "PUT", `${WHOLE_GAMES_PATH}${id}`, await game.text());
  if (!kept.ok) return false;
  const deleted = await callObject(games, from, "DELETE", `${GAMES_PATH}/${id}`);
  return deleted.ok || deleted.status === NOT_FOUND;
}

function callObject(games: GamesNamespace, player: string, method: string, path: string, body?: string): Promise<Response> {
  return games.getByName(player).fetch(new Request(new URL(path, OBJECT_ORIGIN), { method, ...(body === undefined ? {} : { body }) }));
}

/** The request, saying how long after it the player's games are kept, or that they are kept for good, whatever the browser says of it. */
function keptAsLongAs(seconds: number | null, request: Request): Request {
  const headers = new Headers(request.headers);
  if (seconds === null) headers.delete(FORGET_AFTER_HEADER);
  else headers.set(FORGET_AFTER_HEADER, String(seconds));
  return new Request(request, { headers });
}

function accountKey(id: string): string {
  return `account:${id}`;
}

function guestKey(id: string): string {
  return `guest:${id}`;
}

function guestIdOf(request: Request): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === GUEST_COOKIE && value !== undefined && GUEST_ID.test(value)) return value;
  }
  return null;
}

/** The guest's cookie, for the games API only; secure wherever the app is reached over HTTPS. */
function guestCookie(id: string, url: URL, maxAge: number): string {
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return `${GUEST_COOKIE}=${id}; Path=${GAMES_PATH}; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

function withCookies(response: Response, cookies: readonly string[]): Response {
  if (cookies.length === 0) return response;
  const answer = new Response(response.body, response);
  for (const cookie of cookies) answer.headers.append("set-cookie", cookie);
  return answer;
}
