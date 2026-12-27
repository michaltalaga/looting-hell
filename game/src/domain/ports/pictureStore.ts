/** Keeps pictures from one visit to the next. Each goes by a name that says all it is made of, so that one kept is never out of date; one that isn't there, or can't be kept, only has to be made again. */
export interface PictureStore {
  read(name: string): Promise<string | null>;
  keep(name: string, picture: string): Promise<void>;
}
