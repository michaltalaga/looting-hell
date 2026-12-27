import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { answerGames, FORGET_AFTER_HEADER, MAX_GAME_BYTES, MAX_SUMMARY_BYTES, WHOLE_GAMES_PATH } from "../../worker/games/gamesApi.ts";
import { GamesObject } from "../../worker/games/gamesObject.ts";
import { answerGamesRequest, forgetGamesOfAccount, GUEST_COOKIE, GUEST_COOKIE_SECONDS, type GamesNamespace, type GamesRoute } from "../../worker/games/players.ts";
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

  test("keep a game moved here from another player as it was there, however often it comes", () => {
    const from = savedGames().games;
    const to = savedGames().games;
    const id = from.create(write("Mad Meg's mob"))?.id ?? "";
    const moving = from.whole(id);
    assert.ok(moving);
    assert.equal(to.putWhole(moving), "kept");
    assert.equal(to.putWhole(moving), "kept");
    assert.deepEqual(to.whole(id), moving);
    assert.deepEqual(from.whole(id), moving, "it is the other player's until they delete it");
  });

  test("keep a game played on since it was moved here, though the older one comes again", () => {
    const from = savedGames().games;
    const { games: to, tick } = savedGames();
    const id = from.create(write("Mad Meg's mob"))?.id ?? "";
    const moving = from.whole(id);
    assert.ok(moving);
    to.putWhole(moving);
    tick();
    to.save(id, write("Mad Meg's mob", 3));
    const played = to.whole(id);

    to.putWhole(moving);

    assert.deepEqual(to.whole(id), played);
  });

  test("refuse a moved game past the most one player keeps", () => {
    const from = savedGames().games;
    const to = new SavedGames(sqlite(), () => 1_000, () => crypto.randomUUID());
    for (let i = 0; i < MAX_GAMES_PER_PLAYER; i++) to.create(write(`Band ${i}`));
    const moving = from.whole(from.create(write("One too many"))?.id ?? "");
    assert.ok(moving);
    assert.equal(to.putWhole(moving), "full");
    assert.equal(to.list().length, MAX_GAMES_PER_PLAYER);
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
    const moving = games.whole(kept.id);
    assert.ok(moving);
    const to = savedGames().games;
    to.putWhole(moving);
    assert.deepEqual(to.steps(kept.id), [step(1)]);
    games.removeAll();
    assert.deepEqual([games.list(), games.steps(kept.id)], [[], []]);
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

describe("a player's object", () => {
  const DAY_SECONDS = 24 * 60 * 60;

  /** A player's object, with the alarm Cloudflare would keep for it. */
  function player() {
    const alarms: number[] = [];
    const object = new GamesObject({
      storage: {
        sql: sqlite(),
        getAlarm: () => Promise.resolve(alarms.at(-1) ?? null),
        setAlarm: (at) => {
          alarms.push(at);
          return Promise.resolve();
        },
      },
    });
    const ask = (method: string, keptSeconds?: number, body?: unknown) => object.fetch(new Request(GAMES, { method, headers: keptSeconds === undefined ? {} : { [FORGET_AFTER_HEADER]: String(keptSeconds) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }));
    const kept = async () => ((await (await ask("GET")).json()) as { games: unknown[] }).games.length;
    return { object, alarms, ask, kept };
  }

  test("forgets a guest's games once nobody has come for as long as they are kept", async () => {
    const { object, alarms, ask, kept } = player();
    const before = Date.now();
    await ask("POST", 10 * DAY_SECONDS, write("Mad Meg's mob"));
    assert.equal(alarms.length, 1);
    assert.ok((alarms[0] ?? 0) >= before + 10 * DAY_SECONDS * 1000);
    assert.equal(await kept(), 1);

    object.alarm();

    assert.equal(await kept(), 0);
  });

  test("puts that off with each visit, but not at every request", async () => {
    const { alarms, ask } = player();
    await ask("GET", DAY_SECONDS);
    await ask("GET", DAY_SECONDS);
    assert.equal(alarms.length, 1);
    await ask("GET", 3 * DAY_SECONDS);
    assert.equal(alarms.length, 2);
  });

  test("keeps an account's games for good", async () => {
    const { alarms, ask } = player();
    await ask("POST", undefined, write("Landsknechts"));
    assert.deepEqual(alarms, []);
  });
});

/** What a player's object answers to a request it doesn't handle itself; null hands it on. */
type Trouble = (player: string, request: Request) => Response | null;

/** Every player's games object, each on a database of its own, and the route the Worker gives the games API. */
function world(signedIn: string | null = null, trouble: Trouble = () => null) {
  const objects = new Map<string, SavedGames>();
  const requests: { player: string; request: Request }[] = [];
  let guests = 0;
  const games: GamesNamespace = {
    getByName: (name) => ({
      fetch: async (request) => {
        const object = objects.get(name) ?? savedGames().games;
        objects.set(name, object);
        requests.push({ player: name, request });
        return trouble(name, request) ?? answerGames(request, object);
      },
    }),
  };
  const route: GamesRoute = { signedInId: () => Promise.resolve(signedIn), games, newGuestId: () => `11111111-1111-1111-1111-${String(++guests).padStart(12, "0")}` };
  return { route, objects, requests };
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

  test("a guest's games are never lost on the way to their account: one that can't be moved is tried again at the next request", async () => {
    const failing: { step: (request: Request) => boolean }[] = [
      { step: ({ method, url }) => method === "GET" && url.includes(WHOLE_GAMES_PATH) },
      { step: ({ method, url }) => method === "PUT" && url.includes(WHOLE_GAMES_PATH) },
      { step: ({ method }) => method === "DELETE" },
    ];
    for (const { step } of failing) {
      for (const failure of [() => new Response(null, { status: 500 }), () => {
        throw new Error("cut off");
      }]) {
        let broken = true;
        const guest = world(null, (_player, request) => (broken && step(request) ? failure() : null));
        const created = await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Mad Meg's mob")), guest.route);
        const cookie = cookieHeader(guestCookieOf(created));
        const guests = `guest:${cookie.split("=")[1]}`;
        const signedIn = { ...guest.route, signedInId: () => Promise.resolve("ada") };
        const keptBy = (player: string) => guest.objects.get(player)?.list().length ?? 0;

        const first = await answerGamesRequest(fromApp("GET", "/api/games", cookie), signedIn);
        assert.equal(first.status, 200);
        assert.equal(guestCookieOf(first), null, "the guest's cookie stays");
        assert.ok(keptBy(guests) + keptBy("account:ada") > 0);

        broken = false;
        const second = await answerGamesRequest(fromApp("GET", "/api/games", cookie), signedIn);
        assert.match(guestCookieOf(second) ?? "", /Max-Age=0/);
        assert.deepEqual([keptBy(guests), keptBy("account:ada")], [0, 1]);
      }
    }
  });

  test("another player's game isn't found by its id, nor saved over or deleted", async () => {
    const { route, objects } = world("ada");
    const created = await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Landsknechts")), route);
    const { id } = (await created.json()) as { id: string };
    const other = { ...route, signedInId: () => Promise.resolve("bob") };

    for (const request of [fromApp("GET", `/api/games/${id}`), fromApp("GET", `/api/games/${id}/steps`), fromApp("PUT", `/api/games/${id}`, undefined, write("Stolen")), fromApp("DELETE", `/api/games/${id}`)]) {
      assert.equal((await answerGamesRequest(request, other)).status, 404);
    }

    assert.deepEqual(objects.get("account:ada")?.load(id)?.state, write("Landsknechts").state);
  });

  test("an account's games are forgotten with it, and nobody else's", async () => {
    const { route, objects } = world("ada");
    await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Landsknechts")), route);
    await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Mad Meg's mob")), { ...route, signedInId: () => Promise.resolve("bob") });

    await forgetGamesOfAccount(route.games, "ada");

    assert.deepEqual(objects.get("account:ada")?.list(), []);
    assert.equal(objects.get("account:bob")?.list().length, 1);
  });

  test("an account whose games can't be forgotten says so", async () => {
    const { route } = world("ada", () => new Response(null, { status: 500 }));
    await assert.rejects(forgetGamesOfAccount(route.games, "ada"));
  });

  test("a guest's games are kept as long as their cookie, an account's for good, whatever the browser asks for", async () => {
    const { route, requests } = world();
    const keptFor = () => requests.at(-1)?.request.headers.get(FORGET_AFTER_HEADER);
    const asking = (cookie = "") => new Request(GAMES, { headers: { cookie, [FORGET_AFTER_HEADER]: "1" } });
    const created = await answerGamesRequest(fromApp("POST", "/api/games", undefined, write("Mad Meg's mob")), route);
    assert.equal(keptFor(), String(GUEST_COOKIE_SECONDS));

    await answerGamesRequest(asking(cookieHeader(guestCookieOf(created))), route);
    assert.equal(keptFor(), String(GUEST_COOKIE_SECONDS));

    await answerGamesRequest(asking(), { ...route, signedInId: () => Promise.resolve("ada") });
    assert.equal(keptFor(), null);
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
    assert.equal((await answerGamesRequest(fromApp("GET", "/internal/games/forget-all"), route)).status, 404);
  });

  test("a guest's cookie isn't marked secure on a local address served over HTTP", async () => {
    const { route } = world();
    const local = new Request("http://127.0.0.1:8788/api/games", { method: "POST", headers: { origin: "http://127.0.0.1:8788" }, body: JSON.stringify(write("x")) });
    const cookie = guestCookieOf(await answerGamesRequest(local, route));
    assert.ok(cookie && !cookie.includes("Secure"));
  });
});
