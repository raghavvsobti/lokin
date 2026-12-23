import * as Contacts from 'expo-contacts/legacy';

import { fromContact, type ContactCard, type PhoneContact, type Picked } from './links';

export const canPickContact = true;
export const canListContacts = true;

/**
 * Open the phone's own contact picker and return the one person picked.
 * Betterish reads that single contact and keeps only the name, number, birthday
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

/**
 * The name saved in the phone book for each of these numbers (last 9 digits), so a WhatsApp call from
 * "Maa" matches the Squad person "Nani" with the same number. Never asks for access, never stores the book.
 */
export async function contactNamesFor(phones: string[]): Promise<Record<string, string>> {
  if (!phones.length) return {};
  const perm = await Contacts.getPermissionsAsync();
  if (!perm.granted) return {};
  const want = new Set(phones);
  const { data } = await Contacts.getContactsAsync({ fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers] });
  const out: Record<string, string> = {};
  for (const c of data) {
    for (const n of c.phoneNumbers ?? []) {
      const k = (n.number ?? '').replace(/\D/g, '').slice(-9);
      if (c.name && want.has(k)) out[k] = c.name;
    }
  }
  return out;
}
