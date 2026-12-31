import type { Fetch } from "../cloudflare/cloudflareApi.ts";

/** Cloudflare's answer to whoever asks too often: its API takes 1,200 calls in five minutes from an account, whoever makes them. */
const TOO_MANY = 429;
const FIRST_WAIT_MS = 2_000;
const TRIES = 7;

const later = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Asks again where it was asked too often, after twice as long each time. */
export function patiently(fetch: Fetch, wait: (ms: number) => Promise<void> = later): Fetch {
  return async (url, init) => {
    let answer = await fetch(url, init);
    for (let tried = 1; tried < TRIES && answer.status === TOO_MANY; tried += 1) {
      await wait(FIRST_WAIT_MS * 2 ** (tried - 1));
      answer = await fetch(url, init);
    }
    return answer;
  };
}
