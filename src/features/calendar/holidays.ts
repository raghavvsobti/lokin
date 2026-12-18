import type { Day } from '@/lib/time';

export type HolidayKind = 'uae' | 'india';
export type Holiday = { day: Day; name: string; kind: HolidayKind; moon?: boolean };

/**
 * UAE public holidays (Cabinet Resolution 27 of 2024) and the main Indian festivals, 2026 and 2027.
 * Islamic dates are the expected ones from astronomical calculation; the UAE confirms them after the
 * moon is sighted, so they can move by a day (`moon`). Indian festival dates follow the central
 * government list for Delhi. Add the next year here before it starts.
 */
const UAE: [Day, string, boolean?][] = [
  ['2026-01-01', 'New Year’s Day'],
  ['2026-03-20', 'Eid Al Fitr', true], ['2026-03-21', 'Eid Al Fitr holiday', true], ['2026-03-22', 'Eid Al Fitr holiday', true],
  ['2026-05-26', 'Arafat Day', true],
  ['2026-05-27', 'Eid Al Adha', true], ['2026-05-28', 'Eid Al Adha holiday', true], ['2026-05-29', 'Eid Al Adha holiday', true],
  ['2026-06-16', 'Islamic New Year', true],
  ['2026-08-25', 'Prophet Muhammad’s Birthday', true],
  ['2026-12-02', 'UAE National Day'], ['2026-12-03', 'UAE National Day holiday'],
  ['2027-01-01', 'New Year’s Day'],
  ['2027-03-09', 'Eid Al Fitr', true], ['2027-03-10', 'Eid Al Fitr holiday', true], ['2027-03-11', 'Eid Al Fitr holiday', true],
  ['2027-05-15', 'Arafat Day', true],
  ['2027-05-16', 'Eid Al Adha', true], ['2027-05-17', 'Eid Al Adha holiday', true], ['2027-05-18', 'Eid Al Adha holiday', true],
  ['2027-06-06', 'Islamic New Year', true],
  ['2027-08-14', 'Prophet Muhammad’s Birthday', true],
  ['2027-12-02', 'UAE National Day'], ['2027-12-03', 'UAE National Day holiday'],
];

const INDIA: [Day, string][] = [
  ['2026-01-14', 'Makar Sankranti'], ['2026-01-26', 'Republic Day'], ['2026-02-15', 'Maha Shivratri'],
  ['2026-03-04', 'Holi'], ['2026-08-15', 'Independence Day'], ['2026-08-26', 'Onam'], ['2026-08-28', 'Raksha Bandhan'],
  ['2026-09-04', 'Janmashtami'], ['2026-09-14', 'Ganesh Chaturthi'], ['2026-10-02', 'Gandhi Jayanti'],
  ['2026-10-20', 'Dussehra'], ['2026-10-29', 'Karwa Chauth'], ['2026-11-08', 'Diwali'], ['2026-11-10', 'Govardhan Puja'],
  ['2026-11-11', 'Bhai Dooj'], ['2026-11-15', 'Chhath Puja'], ['2026-11-24', 'Guru Nanak Jayanti'], ['2026-12-25', 'Christmas'],
  ['2027-01-14', 'Makar Sankranti'], ['2027-01-15', 'Pongal'], ['2027-01-26', 'Republic Day'], ['2027-02-11', 'Vasant Panchami'],
  ['2027-03-06', 'Maha Shivratri'], ['2027-03-22', 'Holika Dahan'], ['2027-03-23', 'Holi'], ['2027-04-07', 'Ugadi and Gudi Padwa'],
  ['2027-04-14', 'Baisakhi'], ['2027-04-15', 'Ram Navami'], ['2027-07-05', 'Rath Yatra'], ['2027-08-15', 'Independence Day'],
  ['2027-08-17', 'Raksha Bandhan'], ['2027-08-25', 'Janmashtami'], ['2027-09-04', 'Ganesh Chaturthi'], ['2027-09-12', 'Onam'],
  ['2027-10-02', 'Gandhi Jayanti'], ['2027-10-09', 'Dussehra'], ['2027-10-18', 'Karwa Chauth'], ['2027-10-28', 'Naraka Chaturdashi'],
  ['2027-10-29', 'Diwali'], ['2027-10-30', 'Govardhan Puja'], ['2027-10-31', 'Bhai Dooj'], ['2027-11-04', 'Chhath Puja'],
  ['2027-12-25', 'Christmas'],
];

export const HOLIDAYS: readonly Holiday[] = [
  ...UAE.map(([day, name, moon]) => ({ day, name, kind: 'uae' as const, ...(moon ? { moon: true } : {}) })),
  ...INDIA.map(([day, name]) => ({ day, name, kind: 'india' as const })),
];

export const HOLIDAY_LABEL: Record<HolidayKind, string> = { uae: 'UAE public holiday', india: 'Indian festival' };

/** Holidays between two days, both included, leaving out the kinds that are hidden. */
export function holidaysIn(from: Day, to: Day, hidden: readonly HolidayKind[] = []): Holiday[] {
  return HOLIDAYS.filter((h) => h.day >= from && h.day <= to && !hidden.includes(h.kind));
}
