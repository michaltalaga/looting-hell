// Run with: node --test ".github/scripts/*.test.mjs"
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { GitHubApiError, gitHubBranches, LIVE_BRANCH, LiveDivergedError, Moved, moveLive } from "./moveLive.mjs";

const TESTED = "c0ffee";
const LIVE_TIP = "bada55";

/** Branches in memory: live's tip and how TESTED stands against it. Records every change. */
function fakeBranches({ tip, standing }) {
  const changes = [];
  return {
    changes,
    tip: async (name) => (name === LIVE_BRANCH ? tip : undefined),
    compare: async (base, head) => {
      assert.deepEqual([base, head], [tip, TESTED]);
      return standing;
    },
    create: async (name, commit) => void changes.push(["create", name, commit]),
    fastForward: async (name, commit) => void changes.push(["fastForward", name, commit]),
  };
}

describe("moveLive", () => {
  test("creates live at the tested commit when there is no live yet", async () => {
    const branches = fakeBranches({ tip: undefined });

    assert.equal(await moveLive(branches, TESTED), Moved.created);
    assert.deepEqual(branches.changes, [["create", LIVE_BRANCH, TESTED]]);
  });

  test("fast-forwards live to a newer tested commit", async () => {
    const branches = fakeBranches({ tip: LIVE_TIP, standing: "ahead" });

    assert.equal(await moveLive(branches, TESTED), Moved.forward);
    assert.deepEqual(branches.changes, [["fastForward", LIVE_BRANCH, TESTED]]);
  });

  test("leaves live alone when it is at the tested commit already", async () => {
    const branches = fakeBranches({ tip: TESTED, standing: "identical" });

    assert.equal(await moveLive(branches, TESTED), Moved.alreadyThere);
    assert.deepEqual(branches.changes, []);
  });

  test("never moves live back to an older tested commit", async () => {
    const branches = fakeBranches({ tip: LIVE_TIP, standing: "behind" });

    assert.equal(await moveLive(branches, TESTED), Moved.alreadyAhead);
    assert.deepEqual(branches.changes, []);
  });

  test("refuses to move live when it holds commits the tested commit doesn't", async () => {
    const branches = fakeBranches({ tip: LIVE_TIP, standing: "diverged" });

    await assert.rejects(moveLive(branches, TESTED), LiveDivergedError);
    assert.deepEqual(branches.changes, []);
  });
});

describe("gitHubBranches", () => {
  const API = "https://api.github.test";
  const REPOSITORY = "owner/repo";

  /** A fetch that answers every request with the next of `responses`, and records the requests. */
  function fakeFetch(...responses) {
    const requests = [];
    const fetch = async (url, init) => {
      requests.push({ url, method: init.method, body: init.body && JSON.parse(init.body), auth: init.headers.Authorization });
      const { status = 200, body = {} } = responses.shift();
      return new Response(JSON.stringify(body), { status });
    };
    return { fetch, requests };
  }

  const branchesOver = (fetch) => gitHubBranches({ fetch, apiUrl: API, repository: REPOSITORY, token: "t" });

  test("reads a branch's tip, with the token", async () => {
    const { fetch, requests } = fakeFetch({ body: { object: { sha: LIVE_TIP } } });

    assert.equal(await branchesOver(fetch).tip("live"), LIVE_TIP);
    assert.deepEqual(requests, [
      { url: `${API}/repos/${REPOSITORY}/git/ref/heads/live`, method: "GET", body: undefined, auth: "Bearer t" },
    ]);
  });

  test("reads a missing branch as no tip", async () => {
    const { fetch } = fakeFetch({ status: 404 });

    assert.equal(await branchesOver(fetch).tip("live"), undefined);
  });

  test("creates a branch as a new ref", async () => {
    const { fetch, requests } = fakeFetch({ status: 201 });

    await branchesOver(fetch).create("live", TESTED);

    assert.equal(requests[0].method, "POST");
    assert.equal(requests[0].url, `${API}/repos/${REPOSITORY}/git/refs`);
    assert.deepEqual(requests[0].body, { ref: "refs/heads/live", sha: TESTED });
  });

  test("moves a branch without force", async () => {
    const { fetch, requests } = fakeFetch({});

    await branchesOver(fetch).fastForward("live", TESTED);

    assert.equal(requests[0].method, "PATCH");
    assert.equal(requests[0].url, `${API}/repos/${REPOSITORY}/git/refs/heads/live`);
    assert.deepEqual(requests[0].body, { sha: TESTED, force: false });
  });

  test("tells where a commit stands against another", async () => {
    const { fetch, requests } = fakeFetch({ body: { status: "ahead" } });

    assert.equal(await branchesOver(fetch).compare(LIVE_TIP, TESTED), "ahead");
    assert.equal(requests[0].url, `${API}/repos/${REPOSITORY}/compare/${LIVE_TIP}...${TESTED}?per_page=1`);
  });

  test("fails on any other answer than success", async () => {
    for (const call of [
      (branches) => branches.tip("live"),
      (branches) => branches.create("live", TESTED),
      (branches) => branches.fastForward("live", TESTED),
      (branches) => branches.compare(LIVE_TIP, TESTED),
    ]) {
      const { fetch } = fakeFetch({ status: 422 });

      await assert.rejects(call(branchesOver(fetch)), (error) => error instanceof GitHubApiError && error.status === 422);
    }
  });
});
