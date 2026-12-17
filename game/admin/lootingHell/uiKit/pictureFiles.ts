import type { Picture } from "./picture.ts";

/** Reads and writes pictures as files: PNG, JPEG or WebP, by the file's extension. */
export interface PictureFiles {
  read(path: string): Promise<Picture>;
  write(path: string, picture: Picture): Promise<void>;
}
