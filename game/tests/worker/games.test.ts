import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { answerGames, MAX_GAME_BYTES, MAX_SUMMARY_BYTES } from "../../worker/games/gamesApi.ts";
import { answerGamesRequest, GUEST_COOKIE, type GamesNamespace, type GamesRoute } from "../../worker/games/players.ts";
import { MAX_GAMES_PER_PLAYER, MAX_STEPS_PER_GAME, SavedGames, type SqlRunner, type SqlValue } from "../../worker/games/savedGames.ts";

const APP = "https://app.example.com";
const GAMES = `${APP}/api/games`;

/** A Durable Object's SQL storage, played by an in-memory node:sqlite database. */
function sqlite(): SqlRunner {
  const db = new DatabaseSync(":memory:");
  return {
    exec(query, ...bindings) {
      const rows = db.prepare(query).all(...bindings) as Record<string, SqlValue>[];
      return { toArray: () => rows };
    },
  };
}

/** Saved games on a fresh database, with a clock the test moves and ids counted from one. */
function savedGames(): { games: SavedGames; tick: () => void } {
  let now = 1_000;
  let serial = 0;
  const games = new SavedGames(sqlite(), () => now, () => `00000000-0000-0000-0000-${String(++serial).padStart(12, "0")}`);
  return { games, tick: () => (now += 1_000) };
}

const write = (name: string, battles = 0) => ({ summary: { name, battles }, state: { name, battles, fighters: ["Grietje"] }, steps: [] });

describe("one player's saved games", () => {
  test("keep each game's summary and state, the one saved last listed first", () => {
    const { games, tick } = savedGames();
    const first = games.create(write("Mad Meg's mob"));
    tick();
    const second = games.create(write("Landsknechts"));
    assert.ok(first && second);
    assert.deepEqual(games.list().map((game) => game.id), [second.id, first.id]);

    tick();
    assert.equal(games.save(first.id, write("Mad Meg's mob", 3)), "saved");
    assert.deepEqual(games.list().map((game) => game.id), [first.id, second.id]);
    const loaded = games.load(first.id);
    assert.deepEqual(loaded?.state, write("Mad Meg's mob", 3).state);
    assert.ok(loaded && loaded.updatedAt > loaded.createdAt);
  });

  test("refuse to save or delete a game they don't have", () => {
    const { games } = savedGames();
    assert.equal(games.save("missing", write("Nobody")), "missing");
    assert.equal(games.remove("missing"), false);
    assert.equal(games.load("missing"), null);
  });

  test("forget a deleted game", () => {
    const { games } = savedGames();
    const game = games.create(write("Mad Meg's mob"));
    assert.ok(game);
    assert.equal(games.remove(game.id), true);
    assert.deepEqual(games.list(), []);
  });

  test("refuse a new game past the most one player keeps", () => {
    const { games } = savedGames();
    for (let i = 0; i < MAX_GAMES_PER_PLAYER; i++) assert.ok(games.create(write(`Band ${i}`)));
    assert.equal(games.create(write("One too many")), null);
  });

  test("hand every game over and keep games handed to them", () => {
    const from = savedGames().games;
    const to = savedGames().games;
    from.create(write("Mad Meg's mob"));
    const moving = from.takeAll();
    assert.deepEqual(from.list(), []);
    to.putAll(moving);
    to.putAll(moving);
    assert.deepEqual(to.list().map((game) => game.summary), [{ name: "Mad Meg's mob", battles: 0 }]);
  });
});

describe("a game's steps", () => {
  const step = (number: number, what = "played") => ({ number, what });
  const played = (...steps: { number: number; what: string }[]) => ({ ...write("Mad Meg's mob", steps.length), steps });

  test("are kept in order, each save adding its own", () => {
    const { games } = savedGames();
    const id = games.create(played(step(1)))?.id ?? "";
    assert.equal(games.save(id, played(step(2), step(3))), "saved");
    assert.equal(games.save(id, played()), "saved");
    assert.deepEqual(games.steps(id), [step(1), step(2), step(3)]);
  });

  test("sent again are no trouble, but another step in the place of one kept refuses the whole save", () => {
    const { games } = savedGames();
    const id = games.create(played(step(1), step(2)))?.id ?? "";
    assert.equal(games.save(id, played(step(2), step(3))), "saved");
    const before = games.load(id);
    assert.equal(games.save(id, { ...played(step(3, "from another tab"), step(4)), state: "stale" }), "conflict");
    assert.deepEqual(games.load(id), before);
    assert.deepEqual(games.steps(id), [step(1), step(2), step(3)]);
  });

  test("that a later save overtook on its way leave the game as that one saved it", () => {
    const { games } = savedGames();
    const id = games.create(played(step(1)))?.id ?? "";
    games.save(id, played(step(2), step(3)));
    const before = games.load(id);
    assert.equal(games.save(id, { ...played(step(2)), state: "older" }), "saved");
    assert.deepEqual(games.load(id), before);
    assert.deepEqual(games.steps(id), [step(1), step(2), step(3)]);
  });

  test("past the most kept are left out, and the game is saved all the same", () => {
    const { games } = savedGames();
    const id = games.create(played(step(MAX_STEPS_PER_GAME)))?.id ?? "";
    assert.equal(games.save(id, played(step(MAX_STEPS_PER_GAME + 1))), "saved");
    assert.deepEqual(games.steps(id), [step(MAX_STEPS_PER_GAME)]);
  });

  test("go with their game: when it is deleted, and to another player", () => {
    const { games } = savedGames();
    const [kept, gone] = [games.create(played(step(1))), games.create(played(step(1), step(2)))];
    assert.ok(kept && gone);
    games.remove(gone.id);
    assert.deepEqual([games.steps(kept.id), games.steps(gone.id)], [[step(1)], []]);
    const moving = games.takeAll();
    assert.deepEqual(games.steps(kept.id), []);
    const to = savedGames().games;
    to.putAll(moving);
    to.putAll(moving);
    assert.deepEqual(to.steps(kept.id), [step(1)]);
  });
});

describe("the games API of a player's object", () => {
  const send = (games: SavedGames, method: string, path: string, body?: unknown) => answerGames(new Request(`${APP}${path}`, { method, ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }) }), games);

  test("creates, lists, loads, saves and deletes a game", async () => {
    const { games } = savedGames();
    const created = await send(games, "POST", "/api/games", write("Mad Meg's mob"));
    assert.equal(created.status, 201);
    const { id } = (await created.json()) as { id: string };

    const list = (await (await send(games, "GET", "/api/games")).json()) as { games: { id: string }[] };
    assert.deepEqual(list.games.map((game) => game.id), [id]);
    assert.equal((await send(games, "PUT", `/api/games/${id}`, write("Mad Meg's mob", 2))).status, 204);
    const loaded = (await (await send(games, "GET", `/api/games/${id}`)).json()) as { state: unknown };
    assert.deepEqual(loaded.state, write("Mad Meg's mob", 2).state);
    assert.equal((await send(games, "DELETE", `/api/games/${id}`)).status, 204);
    assert.equal((await send(games, "GET", `/api/games/${id}`)).status, 404);
  });

  test("answers with a game's steps, and refuses a save that another tab overtook", async () => {
    const { games } = savedGames();
    const id = games.create({ ...write("Mad Meg's mob"), steps: [{ number: 1 }] })?.id ?? "";
    const { steps: _none, ...older } = write("Mad Meg's mob", 1);
    assert.equal((await send(games, "PUT", `/api/games/${id}`, older)).status, 204);
    assert.equal((await send(games, "PUT", `/api/games/${id}`, { ...older, steps: [{ number: 1, other: true }] })).status, 409);
    const steps = await send(games, "GET", `/api/games/${id}/steps`);
    assert.deepEqual(await steps.json(), { steps: [{ number: 1 }] });
    assert.equal((await send(games, "GET", "/api/games/00000000-0000-0000-0000-000000000009/steps")).status, 404);
    assert.equal((await send(games, "PUT", `/api/games/${id}/steps`, older)).status, 405);
    assert.equal((await send(games, "GET", "/api/games/steps")).status, 404);
  });

  test("refuses broken, incomplete and oversized saves", async () => {
    const { games } = savedGames();
    assert.equal((await send(games, "POST", "/api/games", "{not json")).status, 400);
    assert.equal((await send(games, "POST", "/api/games", { state: {} })).status, 400);
    for (const steps of ["one", [{}], [{ number: 0 }], [{ number: 1.5 }]]) assert.equal((await send(games, "POST", "/api/games", { ...write("x"), steps })).status, 400);
    assert.equal((await send(games, "POST", "/api/games", { summary: [], state: {} })).status, 400);
    assert.equal((await send(games, "POST", "/api/games", { summary: { name: "x".repeat(MAX_SUMMARY_BYTES) }, state: {} })).status, 413);
    assert.equal((await send(games, "POST", "/api/games", { summary: {}, state: "x".repeat(MAX_GAME_BYTES) })).status, 413);
    assert.deepEqual(games.list(), []);
  });

  test("refuses unknown games, ids and methods", async () => {
    const { games } = savedGames();
    assert.equal((await send(games, "PUT", "/api/games/00000000-0000-0000-0000-000000000009", write("Nobody"))).status, 404);
    assert.equal((await send(games, "GET", "/api/games/not-an-id")).status, 404);
    assert.equal((await send(games, "GET", "/api/gamesx")).status, 404);
    assert.equal((await send(games, "PATCH", "/api/games")).status, 405);
    assert.equal((await send(games, "POST", "/api/games/00000000-0000-0000-0000-000000000001", write("x"))).status, 405);
  });

  test("refuses a new game once the player keeps the most allowed", async () => {
    const { games } = savedGames();
    for (let i = 0; i < MAX_GAMES_PER_PLAYER; i++) games.create(write(`Band ${i}`));
    assert.equal((await send(games, "POST", "/api/games", write("One too many"))).status, 409);
  });
});

/** Every player's games object, each on a database of its own, and the route the Worker gives the games API. */
function world(signedIn: string | null = null): { route: GamesRoute; objects: Map<string, SavedGames> } {
  const objects = new Map<string, SavedGames>();
  let guests = 0;
  const games: GamesNamespace = {
    getByName: (name) => ({
      fetch: (request) => {
        const object = objects.get(name) ?? savedGames().games;
        objects.set(name, object);
        return answerGames(request, object);
      },
    }),
  };
  return { route: { signedInId: () => Promise.resolve(signedIn), games, newGuestId: () => `11111111-1111-1111-1111-${String(++guests).padStart(12, "0")}` }, objects };
}

const fromApp = (method: string, path = "/api/games", cookie?: string, body?: unknown) =>
  new Request(`${APP}${path}`, {
    method,
    headers: { ...(method === "GET" ? {} : { origin: APP }), ...(cookie ? { cookie } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

const guestCookieOf = (response: Response) => response.headers.getSetCookie().find((cookie) => cookie.startsWith(`${GUEST_COOKIE}=`)) ?? null;
const cookieHeader = (setCookie: string | null) => setCookie?.split(";")[0] ?? "";

describe("whose games a request reaches", () => {
  test("a newcomer has no games and gets no cookie until their first game", async () => {
    const { route, objects } = world();
    const listed = await answerGamesRequest(fromApp("GET"), route);
    assert.deepEqual(await listed.json(), { games: [] });
    assert.equal(guestCookieOf(listed), null);
    assert.equal((await answerGamesRequest(fromApp("GET", "/api/games/00000000-0000-0000-0000-000000000001"), route)).status, 404);
    assert.equal(objects.size, 0);
  });

  test("a guest's first game sets their cookie, which later finds their games", async () => {
    const { route } = world();
    const created = await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Mad Meg's mob")), route);
    const cookie = guestCookieOf(created);
    assert.match(cookie ?? "", /HttpOnly; SameSite=Lax; Secure/);

    const listed = await answerGamesRequest(fromApp("GET", "/api/games", cookieHeader(cookie)), route);
    assert.equal(((await listed.json()) as { games: unknown[] }).games.length, 1);
    assert.ok(guestCookieOf(listed), "each visit renews the guest's cookie");
    const stranger = await answerGamesRequest(fromApp("GET"), route);
    assert.deepEqual(await stranger.json(), { games: [] });
  });

  test("a signed-in player's games belong to their account", async () => {
    const { route, objects } = world("ada");
    const created = await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Landsknechts")), route);
    assert.equal(created.status, 201);
    assert.equal(guestCookieOf(created), null);
    assert.equal(objects.get("account:ada")?.list().length, 1);
  });

  test("a guest who signs in brings their games to their account, and their cookie goes", async () => {
    const guest = world();
    const created = await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Mad Meg's mob")), guest.route);
    const cookie = cookieHeader(guestCookieOf(created));

    const signedIn = { ...guest.route, signedInId: () => Promise.resolve("ada") };
    const listed = await answerGamesRequest(fromApp("GET", "/api/games", cookie), signedIn);
    assert.equal(((await listed.json()) as { games: unknown[] }).games.length, 1);
    assert.match(guestCookieOf(listed) ?? "", /Max-Age=0/);
    assert.deepEqual(guest.objects.get(`guest:${cookie.split("=")[1]}`)?.list(), []);
    assert.equal(guest.objects.get("account:ada")?.list().length, 1);
  });

  test("ignores a cookie that isn't a guest's id", async () => {
    const { route, objects } = world();
    const listed = await answerGamesRequest(fromApp("GET", "/api/games", `${GUEST_COOKIE}=../../accounts; other=1`), route);
    assert.deepEqual(await listed.json(), { games: [] });
    assert.equal(objects.size, 0);
  });

  test("refuses changes sent from another site, and paths outside the games API", async () => {
    const { route } = world("ada");
    const elsewhere = new Request(GAMES, { method: "POST", headers: { origin: "https://evil.example.com" }, body: JSON.stringify(write("x")) });
    assert.equal((await answerGamesRequest(elsewhere, route)).status, 403);
    assert.equal((await answerGamesRequest(fromApp("GET", "/internal/games/take-all"), route)).status, 404);
  });

  test("a guest's cookie isn't marked secure on a local address served over HTTP", async () => {
    const { route } = world();
    const local = new Request("http://127.0.0.1:8788/api/games", { method: "POST", headers: { origin: "http://127.0.0.1:8788" }, body: JSON.stringify(write("x")) });
    const cookie = guestCookieOf(await answerGamesRequest(local, route));
    assert.ok(cookie && !cookie.includes("Secure"));
  });
});
