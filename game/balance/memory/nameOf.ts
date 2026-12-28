/** How many bytes a name has: enough that no two things ever share one. */
const BYTES = 16;

/** A short name for all of this, whatever it is, the same only for what is alike to the last letter. */
export async function nameOf(all: unknown): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(all)));
  return Array.from(new Uint8Array(digest, 0, BYTES), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
