/** A file of the site's that a page, or a thread beside it, asked for. */
export interface AskedFile {
  readonly address: string;
  /** Its size after unpacking. */
  readonly bytes: number;
  /** Whether it came from the server, not out of the browser's cache. */
  readonly downloaded: boolean;
  /** When it was asked for, in ms since 1970, which a page and its threads count alike. */
  readonly at: number;
}

/**
 * Bytes that came to the page: each file once, as every thread beside the page asks for what the page has too, and is
 * given it by the browser's cache. A file downloaded more than once counts as often as that.
 */
export function bytesOf(files: readonly AskedFile[]): number {
  const downloads = new Map<string, number>();
  for (const { address, downloaded } of files) downloads.set(address, (downloads.get(address) ?? 0) + (downloaded ? 1 : 0));
  const sizes = new Map(files.map(({ address, bytes }) => [address, bytes]));
  return [...sizes].reduce((sum, [address, bytes]) => sum + bytes * Math.max(1, downloads.get(address) ?? 0), 0);
}

/**
 * Of the files that threads beside the page asked for, those that belong to what is measured since that moment, or all of them
 * where it is 0, as nothing was left behind then. What a thread takes out of the browser's cache after it is for the screen
 * before: that one's work goes on in the threads for as long as the machine takes (2026-12-29: villagers of the camp made a
 * mission 2.5 MB larger in one run of CI), and what the screen measured needs, the page has asked for itself.
 */
export const loadedByThreads = (files: readonly AskedFile[], since: number): AskedFile[] => files.filter(({ at, downloaded }) => since === 0 || (downloaded && at >= since));
