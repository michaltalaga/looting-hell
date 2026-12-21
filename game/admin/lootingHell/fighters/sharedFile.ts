import { access, rename } from "node:fs/promises";

/**
 * A file fighters share, such as the clips of every fighter on one body, made where it isn't yet: made under
 * another name and then renamed, so it is whole or not there at all, should two fighters make it at once.
 */
export async function sharedFile(file: string, make: (making: string) => Promise<void>): Promise<void> {
  if (await exists(file)) return;
  const making = `${file}.making.glb`;
  await make(making);
  await rename(making, file);
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
