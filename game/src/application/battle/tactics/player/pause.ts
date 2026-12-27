/** Whether time stands still, as it may only while nobody fights: the player has stopped it, or it waits for what they do about somebody who has come in sight. */
export class Pause {
  private stopped: "byPlayer" | "atSight" | null = null;
  private awaits = false;

  /** Whether time stands still until the player has it go on. */
  get isOn(): boolean {
    return this.stopped !== null;
  }

  /** Whether somebody has come in sight for the first time and the player has given no order since. */
  get awaitsOrder(): boolean {
    return this.awaits;
  }

  /** The player stops time, or has it go on. */
  set(isOn: boolean): void {
    this.stopped = isOn ? "byPlayer" : null;
    this.awaits = false;
  }

  /** Somebody has come in sight: whether time is to wait for the player's order. */
  awaitOrder(isToWait: boolean): void {
    this.awaits = isToWait;
  }

  /** Has time stand still once the band has stopped for somebody who came in sight, who go on their round and might notice the band while the player still thinks. Says whether it does. */
  waitFor(isAnybodyUnderWay: boolean): boolean {
    if (!this.awaits || isAnybodyUnderWay) return false;
    this.stopped = "atSight";
    return true;
  }

  /** The player has given an order. Their own pause holds while they give more, unless a fight has begun. */
  goOnAfterOrder(isWalking: boolean): void {
    this.awaits = false;
    if (this.stopped === "atSight" || !isWalking) this.stopped = null;
  }
}
