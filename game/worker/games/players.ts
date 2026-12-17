// Whose games a request reaches. A signed-in player's games belong to their account; anyone else plays as a
// guest, known by a random id in a cookie that the first new game sets. When a guest signs in, their games
// move to their account and the cookie goes.
import { GAMES_PATH, isGamesPath, PUT_ALL_PATH, TAKE_ALL_PATH } from "./gamesApi.ts";

/** The guest's id. It reaches only the games API. */
export const GUEST_COOKIE = "lh_guest";
/** How long a guest's cookie lasts since their last visit: the longest a browser keeps one, 400 days. */
export const GUEST_COOKIE_SECONDS = 400 * 24 * 60 * 60;
const GUEST_ID = /^[0-9a-f-]{36}$/;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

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
  if (request.method !== "GET" && request.headers.get("origin") !== url.origin) return new Response("Change games from the game's own pages.", { status: FORBIDDEN });
  const accountId = await route.signedInId(request);
  const guestId = guestIdOf(request);
  const cookies: string[] = [];
  if (accountId !== null && guestId !== null) {
    await moveGames(route.games, guestKey(guestId), accountKey(accountId), url);
    cookies.push(guestCookie("", url, 0));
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
  return withCookies(await route.games.getByName(player).fetch(request), cookies);
}

/** Moves every game from one player's object to another's. */
async function moveGames(games: GamesNamespace, from: string, to: string, url: URL): Promise<void> {
  const taken = await games.getByName(from).fetch(new Request(new URL(TAKE_ALL_PATH, url), { method: "POST" }));
  const moving = await taken.text();
  await games.getByName(to).fetch(new Request(new URL(PUT_ALL_PATH, url), { method: "POST", body: moving }));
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
