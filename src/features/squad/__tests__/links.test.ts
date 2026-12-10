// Contacts, WhatsApp and Instagram: what lokin takes from a phone contact and
// how it builds links. lokin never reads chats or feeds. It only opens apps.
import { fromContact, instaHandle, instaUrl, whatsAppUrl } from '../links';

describe('fromContact', () => {
  it('SQUAD-Links-01 takes the name, first mobile number and birthday', () => {
    const c = fromContact({
      name: 'Asha Rao',
      phoneNumbers: [{ label: 'work', number: '022 555 0100' }, { label: 'mobile', number: '+91 98200 12345' }],
      birthday: { day: 14, month: 2, year: 1994 },
    });
    expect(c).toEqual({ name: 'Asha Rao', phone: '+91 98200 12345', birthday: { d: 14, m: 2, y: 1994 }, insta: undefined });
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
