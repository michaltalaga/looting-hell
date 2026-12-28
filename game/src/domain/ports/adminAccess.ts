/** Whether whoever plays is an admin, who is given every tool there is for making and testing the game. */
export interface AdminAccess {
  /** Resolves to true when they are; where it can't be known, they aren't. */
  isAdmin(): Promise<boolean>;
}
