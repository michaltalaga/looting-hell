/** More than anything takes that is waited for here. */
const MOST_TIMES = 50_000;

/**
 * Does a step again and again until something holds, and fails where it never does. Only for steps that wait for nothing:
 * no time limit of the test runner can end such a loop, so one that never ends would hang the whole run.
 */
export function repeatUntil(holds: () => boolean, step: () => void, atMost = MOST_TIMES): void {
  for (let times = 0; !holds(); times += 1) {
    if (times === atMost) throw new Error(`Still not so after ${atMost} times`);
    step();
  }
}
