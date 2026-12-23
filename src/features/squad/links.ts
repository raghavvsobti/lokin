/**
 * Contacts, WhatsApp and Instagram. Betterish takes a name, number and birthday
 * from one contact the user picks, and opens WhatsApp or Instagram with a
 * link. It never reads chats, followers or feeds: neither app lets a phone
 * app do that.
 */

/** The fields of a phone contact Betterish reads. Months count from 0, as the phone gives them. */
export type PhoneContact = {
  name?: string;
  firstName?: string;
  lastName?: string;
  phoneNumbers?: { label?: string; number?: string }[];
  birthday?: { day?: number; month?: number; year?: number };
  socialProfiles?: { service?: string; username?: string; url?: string }[];
  urlAddresses?: { url?: string }[];
};

export type Picked = { name: string; phone?: string; birthday?: { d: number; m: number; y?: number }; insta?: string };
/** One phone book entry in the swipe deck. `id` is the phone's own contact id. */
export type ContactCard = Picked & { id: string };

const RESERVED = new Set(['p', 'reel', 'reels', 'explore', 'stories', 'tv', 'accounts', 'direct']);

/** An Instagram handle from a handle, an @handle or a profile link. Null when it cannot be one. */
export function instaHandle(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  const link = s.match(/instagram\.com\/([^/?#]+)/);
  if (link) s = link[1];
  s = s.replace(/^@/, '');
  if (RESERVED.has(s)) return null;
  return /^[a-z0-9._]{1,30}$/.test(s) ? s : null;
}

export const instaUrl = (handle: string): string => `https://www.instagram.com/${handle}/`;

/** A wa.me chat link, with the message filled in when given. Null without a usable number. */
export function whatsAppUrl(phone: string, text?: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

export function fromContact(c: PhoneContact): Picked {
  const name = (c.name ?? [c.firstName, c.lastName].filter(Boolean).join(' ')).trim();
  const phones = (c.phoneNumbers ?? []).filter((p) => p.number);
  const phone = (phones.find((p) => p.label?.toLowerCase() === 'mobile') ?? phones[0])?.number;
  const b = c.birthday;
  const birthday = b && b.day && b.month != null ? { d: b.day, m: b.month, ...(b.year ? { y: b.year } : {}) } : undefined;
  let insta: string | undefined;
  for (const sp of c.socialProfiles ?? []) {
    if (sp.service?.toLowerCase() === 'instagram') insta = instaHandle(sp.username ?? sp.url ?? '') ?? undefined;
  }
  for (const u of c.urlAddresses ?? []) {
    if (!insta && u.url?.includes('instagram.com')) insta = instaHandle(u.url) ?? undefined;
  }
  return { name, phone, birthday, insta };
}

export const BOTIM_PACKAGE = 'im.thebot.messenger';

export type CallWay = { key: 'phone' | 'whatsapp' | 'botim'; label: string; hint: string; url: string | null };

/**
 * The ways to reach someone by voice. WhatsApp and Botim have no link that
 * starts a call: WhatsApp opens the chat, where the call button is. Botim has
 * no chat link at all, so Betterish opens the app with the number on the clipboard.
 */
export function callWays(phone: string | undefined): CallWay[] {
  const wa = phone ? whatsAppUrl(phone) : null;
  if (!phone || !wa) return [];
  return [
    { key: 'phone', label: 'Phone call', hint: 'Uses your SIM.', url: `tel:${phone.replace(/[^\d+]/g, '')}` },
    { key: 'whatsapp', label: 'WhatsApp', hint: 'Opens your chat. Tap call there.', url: wa },
    { key: 'botim', label: 'Botim', hint: 'Opens Botim. Their number is copied.', url: null },
  ];
}

/** The last 9 digits, enough to match +91 98xxxx and 098xxxx as one number. */
const tail = (phone?: string) => (phone ?? '').replace(/\D/g, '').slice(-9);

/**
 * Who the swipe deck still offers: named contacts not swiped left and not already in the squad
 * (same contact, same number, or the same name).
 */
export function deckOf(cards: readonly ContactCard[], people: readonly { name: string; phone?: string; contactId?: string; deletedAt: number | null }[], skips: readonly string[]): ContactCard[] {
  const live = people.filter((p) => p.deletedAt === null);
  const ids = new Set(live.map((p) => p.contactId).filter(Boolean));
  const nums = new Set(live.map((p) => tail(p.phone)).filter((t) => t.length >= 7));
  const names = new Set(live.map((p) => p.name.trim().toLowerCase()));
  const skip = new Set(skips);
  const seen = new Set<string>();
  return cards.filter((c) => {
    const t = tail(c.phone);
    const key = t.length >= 7 ? `n:${t}` : `x:${c.name.trim().toLowerCase()}`;
    if (seen.has(key)) return false; // the same person saved twice in the phone book
    seen.add(key);
    return !skip.has(c.id) && !ids.has(c.id) && !(t.length >= 7 && nums.has(t)) && !names.has(c.name.trim().toLowerCase());
  });
}

/** The deck narrowed by what was typed: name, or the digits of a number. Empty text keeps everyone. */
export function searchDeck(deck: readonly ContactCard[], q: string): ContactCard[] {
  const t = q.trim().toLowerCase();
  if (!t) return [...deck];
  const digits = t.replace(/\D/g, '');
  return deck.filter((c) => c.name.toLowerCase().includes(t) || (digits.length >= 3 && (c.phone ?? '').replace(/\D/g, '').includes(digits)));
}
