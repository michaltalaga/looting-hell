/** What has to be done once content is saved before it shows everywhere it should, such as models made anew of what was changed. */
export interface AfterSave {
  /** Does all that the content now on disk asks for, telling how it goes. Resolves to why something couldn't be done, or null once everything is. */
  run(say: (line: string) => void): Promise<string | null>;
}
