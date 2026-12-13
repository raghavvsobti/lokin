import * as Contacts from 'expo-contacts/legacy';

import { fromContact, type ContactCard, type PhoneContact, type Picked } from './links';

export const canPickContact = true;
export const canListContacts = true;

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

/**
 * The phone book, for the swipe deck. Read on this phone only, held in memory while the deck is
 * open, and never saved or sent anywhere. Only people you swipe right on are kept.
 */
export async function listContacts(): Promise<ContactCard[] | 'denied'> {
  const perm = await Contacts.requestPermissionsAsync();
  if (!perm.granted) return 'denied';
  const F = Contacts.Fields;
  const { data } = await Contacts.getContactsAsync({
    fields: [F.Name, F.FirstName, F.LastName, F.PhoneNumbers, F.Birthday, F.SocialProfiles, F.UrlAddresses],
    sort: Contacts.SortTypes.FirstName,
  });
  return data.flatMap((c) => {
    const p = fromContact(c as PhoneContact);
    return p.name && c.id ? [{ ...p, id: c.id }] : [];
  });
}
