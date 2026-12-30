// Contacts, WhatsApp and Instagram: what Betterish takes from a phone contact and
// how it builds links. Betterish never reads chats or feeds. It only opens apps.
import { fromContact, instaHandle, instaUrl, whatsAppUrl } from '../links';

describe('fromContact', () => {
  it('SQUAD-Links-01 takes the name, first mobile number and birthday', () => {
    const c = fromContact({
      name: 'Asha Rao',
      phoneNumbers: [{ label: 'work', number: '022 555 0100' }, { label: 'mobile', number: '+91 98200 12345' }],
      birthday: { day: 14, month: 2, year: 1994 },
    });
    expect(c).toEqual({ name: 'Asha Rao', phone: '+91 98200 12345', phones: ['022 555 0100'], birthday: { d: 14, m: 2, y: 1994 }, insta: undefined });
  });

  it('SQUAD-Links-02 a contact with no year keeps day and month, and one with nothing keeps the name', () => {
    expect(fromContact({ name: 'Nani', birthday: { day: 3, month: 0 } })).toEqual({ name: 'Nani', phone: undefined, birthday: { d: 3, m: 0 }, insta: undefined });
    expect(fromContact({ firstName: 'Kabir', lastName: 'S' })).toEqual({ name: 'Kabir S', phone: undefined, birthday: undefined, insta: undefined });
  });

  it('SQUAD-Links-03 reads an Instagram handle saved on the contact', () => {
    expect(fromContact({ name: 'A', socialProfiles: [{ service: 'Instagram', username: '@asha.rao' }] }).insta).toBe('asha.rao');
    expect(fromContact({ name: 'A', urlAddresses: [{ url: 'https://www.instagram.com/asha_r/?hl=en' }] }).insta).toBe('asha_r');
  });
});

describe('instaHandle', () => {
  it('SQUAD-Links-04 accepts a handle, an @handle or a profile link', () => {
    expect(instaHandle(' @Asha.Rao ')).toBe('asha.rao');
    expect(instaHandle('instagram.com/asha_r')).toBe('asha_r');
    expect(instaHandle('https://instagram.com/asha_r/')).toBe('asha_r');
  });

  it('SQUAD-Links-05 rejects what cannot be a handle', () => {
    expect(instaHandle('')).toBeNull();
    expect(instaHandle('asha rao')).toBeNull();
    expect(instaHandle('a'.repeat(31))).toBeNull();
    expect(instaHandle('https://instagram.com/p/Cxyz123/')).toBeNull();
  });
});

describe('links', () => {
  it('SQUAD-Links-06 builds the profile and chat links', () => {
    expect(instaUrl('asha_r')).toBe('https://www.instagram.com/asha_r/');
    expect(whatsAppUrl('+91 98200 12345')).toBe('https://wa.me/919820012345');
    expect(whatsAppUrl('+91 98200 12345', 'Hi there')).toBe('https://wa.me/919820012345?text=Hi%20there');
    expect(whatsAppUrl('')).toBeNull();
  });
});

describe('ways to call', () => {
  const { callWays } = require('../links') as typeof import('../links');
  it('SQUAD-Links-11 with a number: phone, WhatsApp and Botim, in that order', () => {
    expect(callWays('+971 50 123 4567').map((w) => w.key)).toEqual(['phone', 'whatsapp', 'botim']);
    expect(callWays('+971 50 123 4567')[0].url).toBe('tel:+971501234567');
    expect(callWays('+971 50 123 4567')[1].url).toBe('https://wa.me/971501234567');
  });
  it('SQUAD-Links-12 Botim has no chat link, so it opens the app and says the number is copied', () => {
    const b = callWays('+971501234567')[2];
    expect(b.url).toBeNull();
    expect(b.hint).toBe('Opens Botim. Their number is copied.');
  });
  it('SQUAD-Links-13 without a number there is no way to call', () => {
    expect(callWays(undefined)).toEqual([]);
    expect(callWays('12')).toEqual([]);
  });
});
