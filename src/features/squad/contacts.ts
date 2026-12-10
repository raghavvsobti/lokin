import type { Picked } from './links';

/** Web and tests: there is no phone book. Native opens the system contact picker (contacts.native.ts). */
export const canPickContact = false;

export async function pickContact(): Promise<Picked | 'denied' | null> {
  return null;
}
