/** Whether the app lock currently hides the app. The Gate writes it, the notify engine reads it. */
let locked = false;

/** True while the lock overlay covers the app. */
export function isLocked(): boolean {
  return locked;
}

/** Called by the Gate only. */
export function setLockedState(v: boolean): void {
  locked = v;
}
