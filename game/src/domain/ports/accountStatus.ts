/** Whether the player is signed in to the game's site. */
export interface AccountStatus {
  /** Resolves to true when a player is signed in; a status that can't be known counts as signed out. */
  signedIn(): Promise<boolean>;
}
