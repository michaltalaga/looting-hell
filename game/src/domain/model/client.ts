/** Somebody who may have a mission done for them and pays for it, by id: who they are, and what they do for a living, in a word or two. */
export interface ClientDefinition {
  readonly id: string;
  readonly name: string;
  readonly trade: string;
}
