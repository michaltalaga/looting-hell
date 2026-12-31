import { describe, expect, it } from "vitest";
import type { BattleLine } from "../../../src/domain/battle/battleLine";
import { CloudBattleLogs } from "../../../src/infrastructure/battleLogs/cloudBattleLogs";

const STARTED = Date.UTC(2026, 11, 31, 15, 45, 7);
const line = (at: number): BattleLine => ({ at, refused: { code: "tooFar" } });

interface Asked {
  readonly address: string;
  readonly init: RequestInit;
  /** Which moments' lines it sends. */
  readonly moments: readonly number[];
  readonly answer: (status: number | "unreachable") => Promise<void>;
}

/** A site that answers when told to, on a clock that the test moves. */
function site() {
  const asked: Asked[] = [];
  let now = 0;
  let tasks: { task: () => void; at: number }[] = [];
  const settled = () => new Promise<void>((done) => setImmediate(done));
  let serial = 0;
  const logs = new CloudBattleLogs({
    fetch: (address, init) =>
      new Promise((resolve, reject) => {
        const moments = (init.body as string).trimEnd().split("\n").map((text) => (JSON.parse(text) as { at: number }).at);
        const answer = (status: number | "unreachable") => {
          if (status === "unreachable") reject(new TypeError("offline"));
          else resolve(new Response(null, { status }));
          return settled();
        };
        asked.push({ address, init, moments, answer });
      }),
    later: (task, ms) => tasks.push({ task, at: now + ms }),
  }, () => `id-${++serial}`);
  const pass = (seconds: number) => {
    now += seconds * 1000;
    const due = tasks.filter(({ at }) => at <= now);
    tasks = tasks.filter(({ at }) => at > now);
    for (const { task } of due) task();
  };
  return { logs, asked, pass, last: () => asked.at(-1) as Asked };
}

describe("battles' logs on their way to the site", () => {
  it("go under a name of their own, by when they began, and without a word of who plays", () => {
    const { logs, asked, pass } = site();
    logs.begin(STARTED).write(line(1));
    logs.begin(STARTED).write(line(1));
    pass(0);
    expect(asked.map(({ address }) => address)).toEqual(["/api/battles/20261231T154507Z-id-1?from=1", "/api/battles/20261231T154507Z-id-2?from=1"]);
    expect(asked[0]?.init.credentials).toBe("omit");
  });

  it("send the first lines at once, and what comes after them together, every few seconds", async () => {
    const { logs, asked, pass, last } = site();
    const log = logs.begin(STARTED);
    log.write(line(1));
    log.write(line(2));
    pass(0);
    expect(last().moments).toEqual([1, 2]);
    await last().answer(204);

    log.write(line(3));
    pass(1);
    log.write(line(4));
    expect(asked).toHaveLength(1);
    pass(10);
    expect(last().moments).toEqual([3, 4]);
    expect(last().address).toMatch(/from=3$/);
    await last().answer(204);
    pass(100);
    expect(asked).toHaveLength(2);
  });

  it("send again what the site couldn't take, with what has come since, waiting longer each time", async () => {
    const { logs, asked, pass, last } = site();
    const log = logs.begin(STARTED);
    log.write(line(1));
    pass(0);
    await last().answer("unreachable");
    log.write(line(2));
    pass(10);
    expect(asked).toHaveLength(1);
    pass(10);
    expect(last().moments).toEqual([1, 2]);
    await last().answer(503);
    pass(20);
    expect(asked).toHaveLength(2);
    pass(20);
    await last().answer(204);
    log.write(line(3));
    pass(10);
    expect(last().address).toMatch(/from=3$/);
  });

  it.each([409, 413])("give up where the site answers %i, and never ask again", async (status) => {
    const { logs, asked, pass, last } = site();
    const log = logs.begin(STARTED);
    log.write(line(1));
    pass(0);
    await last().answer(status);
    log.write(line(2));
    pass(1000);
    log.close();
    logs.leave();
    expect(asked).toHaveLength(1);
  });

  it("give up on a site that is never there", async () => {
    const { logs, asked, pass, last } = site();
    logs.begin(STARTED).write(line(1));
    pass(0);
    for (let tried = 0; tried < 20; tried += 1) {
      await last().answer("unreachable");
      pass(10_000);
    }
    expect(asked.length).toBeLessThan(10);
    logs.leave();
    expect(asked.length).toBeLessThan(10);
  });

  it("send the rest as soon as the battle is left", async () => {
    const { logs, asked, pass, last } = site();
    const log = logs.begin(STARTED);
    log.write(line(1));
    pass(0);
    await last().answer(204);
    log.write(line(2));
    log.close();
    expect(last().moments).toEqual([2]);
    log.write(line(3));
    await last().answer(204);
    pass(100);
    logs.leave();
    expect(asked).toHaveLength(2);
  });

  it("send all that may not have arrived as the page is left, so that it outlives the page, and count it once", async () => {
    const { logs, asked, pass, last } = site();
    const log = logs.begin(STARTED);
    log.write(line(1));
    pass(0);
    expect(last().init.keepalive).toBe(false);
    log.write(line(2));
    logs.leave();
    expect(last().moments).toEqual([1, 2]);
    expect(last().init.keepalive).toBe(true);

    // The page was only put away, and is shown again.
    await last().answer(204);
    await asked[0]?.answer(204);
    log.write(line(3));
    pass(10);
    expect(last().address).toMatch(/from=3$/);
    expect(last().moments).toEqual([3]);
  });
});
