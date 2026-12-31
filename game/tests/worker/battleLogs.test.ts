import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { answerBattlesRequest, type BattleBucket, MAX_LOG_BYTES } from "../../worker/battles/battleLogs.ts";

const APP = "https://app.example.com";
const NAME = "20261231T154500Z-00000000-0000-0000-0000-000000000001";
const OK = 204;

/** A bucket in memory. `meanwhile` runs once, between the next look at a file and what is put there after it. */
function bucket() {
  const files = new Map<string, { text: string; etag: string }>();
  let written = 0;
  const put = (name: string, text: string) => files.set(name, { text, etag: `e${++written}` });
  const store: BattleBucket & { meanwhile: (() => void) | null } = {
    meanwhile: null,
    async get(name) {
      const file = files.get(name);
      store.meanwhile?.();
      store.meanwhile = null;
      return file ? { etag: file.etag, text: async () => file.text } : null;
    },
    async put(name, text, { onlyIf }) {
      const etag = files.get(name)?.etag;
      if ("etagMatches" in onlyIf ? etag !== onlyIf.etagMatches : etag !== undefined) return null;
      put(name, text);
      return {};
    },
  };
  return { store, put, linesOf: (name = NAME) => (files.get(`${name}.jsonl`)?.text ?? "").split("\n").slice(0, -1).map((line) => (JSON.parse(line) as { n: number }).n) };
}

const lines = (...numbers: number[]) => numbers.map((n) => `${JSON.stringify({ n })}\n`).join("");
const sent = (from: number | string, body: string, { name = NAME, origin = APP, method = "POST" } = {}) => new Request(`${APP}/api/battles/${name}?from=${from}`, { method, headers: { origin }, ...(method === "POST" ? { body } : {}) });

describe("the logs of battles", () => {
  test("grow by the lines sent, in one file for each battle", async () => {
    const { store, linesOf } = bucket();
    const another = NAME.replace(/1$/, "2");

    assert.equal((await answerBattlesRequest(sent(1, lines(1, 2)), store)).status, OK);
    assert.equal((await answerBattlesRequest(sent(3, lines(3)), store)).status, OK);
    assert.equal((await answerBattlesRequest(sent(1, lines(1), { name: another }), store)).status, OK);

    assert.deepEqual(linesOf(), [1, 2, 3]);
    assert.deepEqual(linesOf(another), [1]);
  });

  test("take a line once, however often it comes", async () => {
    const { store, linesOf } = bucket();
    await answerBattlesRequest(sent(1, lines(1, 2)), store);

    assert.equal((await answerBattlesRequest(sent(1, lines(1, 2, 3)), store)).status, OK);
    assert.equal((await answerBattlesRequest(sent(2, lines(2)), store)).status, OK);

    assert.deepEqual(linesOf(), [1, 2, 3]);
  });

  test("lose nothing where two requests come at once", async () => {
    const { store, put, linesOf } = bucket();
    store.meanwhile = () => put(`${NAME}.jsonl`, lines(1, 2));
    await answerBattlesRequest(sent(1, lines(1, 2, 3)), store);
    assert.deepEqual(linesOf(), [1, 2, 3]);

    store.meanwhile = () => put(`${NAME}.jsonl`, lines(1, 2, 3, 4));
    await answerBattlesRequest(sent(4, lines(4, 5)), store);
    assert.deepEqual(linesOf(), [1, 2, 3, 4, 5]);
  });

  test("refuse lines after ones they never had, as the log would have a hole", async () => {
    const { store, linesOf } = bucket();
    await answerBattlesRequest(sent(1, lines(1)), store);

    assert.equal((await answerBattlesRequest(sent(3, lines(3)), store)).status, 409);

    assert.deepEqual(linesOf(), [1]);
  });

  test("refuse what is no log, too large, or sent by another site", async () => {
    const { store, linesOf } = bucket();
    const answers = await Promise.all([
      sent(1, "no log\n"),
      sent(1, "[1]\n"),
      sent(1, ""),
      sent(0, lines(1)),
      sent("first", lines(1)),
      sent(1, lines(1), { name: "../kept" }),
      sent(1, lines(1), { origin: "https://elsewhere.example.com" }),
      sent(1, "", { method: "GET" }),
      sent(1, `{"n":"${"x".repeat(MAX_LOG_BYTES)}"}\n`),
    ].map((request) => answerBattlesRequest(request, store)));

    assert.deepEqual(answers.map(({ status }) => status), [400, 400, 400, 400, 400, 404, 403, 405, 413]);
    assert.deepEqual(linesOf(), []);
  });

  test("grow no further than the largest log", async () => {
    const { store } = bucket();
    const half = `{"n":"${"x".repeat(MAX_LOG_BYTES / 2)}"}\n`;
    assert.equal((await answerBattlesRequest(sent(1, half), store)).status, OK);
    assert.equal((await answerBattlesRequest(sent(2, half), store)).status, 413);
  });
});
