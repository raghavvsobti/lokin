import * as SecureStore from 'expo-secure-store';

import { localePrefs } from '@/lib/format';

import type { Contact, EmergencyCard } from './store';

/** Emergency numbers by region (HS-5, GLOW Emergency R1). Anywhere else is 112. */
const NUMBERS: Record<string, string> = { IN: '112', US: '911', CA: '911', GB: '999', IE: '112', AU: '000', NZ: '111', DE: '112', FR: '112', ZA: '112' };
const REGION_NAME: Record<string, string> = { IN: 'India', US: 'United States', CA: 'Canada', GB: 'United Kingdom', IE: 'Ireland', AU: 'Australia', NZ: 'New Zealand', DE: 'Germany', FR: 'France', ZA: 'South Africa' };

/** The emergency number the table gives for a region. */
export function emergencyNumber(region: string | null | undefined): string {
  return NUMBERS[(region ?? '').toUpperCase()] ?? '112';
}

/** The region name for the note under the number, or the code when unknown. */
export const regionName = (region: string | null | undefined): string => REGION_NAME[(region ?? '').toUpperCase()] ?? (region ?? '').toUpperCase();

/** 2 to 5 digits only. */
export const validNumber = (s: string): boolean => /^\d{2,5}$/.test(s.trim());

/** What the call button dials: the user's number, else the table's for the card region, else the device region. */
export function dialNumber(card: Pick<EmergencyCard, 'numberOverride' | 'region'>, deviceRegion: string = localePrefs().region): string {
  if (card.numberOverride && validNumber(card.numberOverride)) return card.numberOverride.trim();
  return emergencyNumber(card.region ?? deviceRegion);
}

/** True while the number is the table value, so the note may say it follows the country. */
export const followsCountry = (card: Pick<EmergencyCard, 'numberOverride'>): boolean => !(card.numberOverride && validNumber(card.numberOverride));

/** "+91 98450-12345 ext 22" -> "+919845012345". Digits and a leading plus only; an extension is dropped. */
export function dialString(phone: string): string {
  const main = phone.replace(/\s*(ext\.?|x|extension)\s*\d+\s*$/i, '');
  const lead = main.trim().startsWith('+') ? '+' : '';
  return lead + main.replace(/\D/g, '');
}

/** Keep digits, plus, spaces and dashes. */
export const cleanPhone = (s: string): string => s.replace(/[^\d+\s-]/g, '');

/** A contact that can be dialled. */
export const hasNumber = (c: Contact): boolean => dialString(c.phone).replace('+', '').length > 0;

/** The key the lock overlay reads without loading the stores (GLOW Emergency R7). */
export const MIRROR_KEY = 'lokin.emergency.card';

/** What the lock overlay shows: the card and the number to dial. */
export type CardMirror = Pick<EmergencyCard, 'blood' | 'allergies' | 'conditions' | 'otherMeds' | 'contacts'> & { number: string; meds: string[] };

export const mirrorOf = (card: EmergencyCard, meds: string[], deviceRegion?: string): CardMirror => ({
  blood: card.blood, allergies: card.allergies, conditions: card.conditions, otherMeds: card.otherMeds, contacts: card.contacts,
  number: dialNumber(card, deviceRegion), meds,
});

/** Write the mirror to the secure store. Silent where there is no secure store (web). */
export async function writeMirror(m: CardMirror): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(MIRROR_KEY, JSON.stringify(m));
    return true;
  } catch {
    return false;
  }
}
