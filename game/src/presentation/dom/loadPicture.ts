/** Loads a picture, and gives it to be held on to: a browser shows one at once only for as long as it still has it. */
export async function loadPicture(url: string): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = url;
  try {
    await picture.decode();
  } catch {
    // One that can't be loaded is shown as the browser shows such.
  }
  return picture;
}
