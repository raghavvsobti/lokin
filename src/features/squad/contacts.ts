import type { ContactCard, Picked } from './links';

/** Web and tests: there is no phone book. Native opens the system contact picker (contacts.native.ts). */
export const canPickContact = false;
export const canListContacts = false;

export async function pickContact(): Promise<Picked | 'denied' | null> {
  return null;
}

export async function listContacts(): Promise<ContactCard[] | 'denied'> {
  return [];
}

/** Web and tests: no phone book, so no saved names. */
export async function contactNamesFor(_phones: string[]): Promise<Record<string, string>> {
  return {};
}
