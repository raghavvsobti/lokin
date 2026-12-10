import * as Contacts from 'expo-contacts/legacy';

import { fromContact, type PhoneContact, type Picked } from './links';

export const canPickContact = true;

/**
 * Open the phone's own contact picker and return the one person picked.
 * lokin reads that single contact and keeps only the name, number, birthday
 * and Instagram handle. It never uploads or scans the phone book.
 */
export async function pickContact(): Promise<Picked | 'denied' | null> {
  const perm = await Contacts.requestPermissionsAsync();
  if (!perm.granted) return 'denied';
  const c = await Contacts.presentContactPickerAsync();
  return c ? fromContact(c as PhoneContact) : null;
}
