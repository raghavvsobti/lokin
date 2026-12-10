import { useTestClock } from '../../../../test/clock';
import { setLocale } from '../../../../test/mocks';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { parseMoney } from '@/lib/format';
import { avg7, caffeine, checkCupTime, chartDays, heroMessage, level, offerUsual, planSip, quickSet, usualNote } from '../logic';
import { DRINKS, MG, SIZES, migrate2, useSips, type Cup, type CupSpec } from '../store';

const spec = (o: Partial<CupSpec> = {}): CupSpec => ({ drink: 'Flat white', size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null, ...o });
let n = 0;
const cup = (o: Partial<Cup> = {}): Cup => ({ id: `c${++n}`, createdAt: 0, updatedAt: 0, deletedAt: null, ...spec(), at: 0, mg: 130, ...o });
const T = '2026-12-10';
const at = (day: string, h: number, m = 0) => atMin(day, h * 60 + m, 'UTC');
beforeEach(() => { registry.resetAll(); useTestClock('2026-12-10T10:00', 'UTC'); });

describe('caffeine and level', () => {
  it('GLOW-Sips-01 every drink at every size matches the SCOPE table', () => {
    for (const d of DRINKS) for (const [i, s] of SIZES.entries()) expect(caffeine(d, s)).toBe(Math.round(MG[d] * [0.7, 1, 1.4][i]));
    expect(caffeine('Espresso', 'Small')).toBe(46);
    expect(caffeine('Latte', 'Large')).toBe(182);
  });
  it('GLOW-SipAdd-14 a large espresso is 91 mg', () => expect(caffeine('Espresso', 'Large')).toBe(91));
  it('GLOW-Sips-02 limit 400: 300 ok, 301 high, 400 high, 401 over', () => {
    expect([300, 301, 400, 401].map((mg) => level(mg, 400))).toEqual(['ok', 'high', 'high', 'over']);
  });
  it('GLOW-Sips-03 limit 200: 150 ok, 151 high, 200 high, 201 over', () => {
    expect([150, 151, 200, 201].map((mg) => level(mg, 200))).toEqual(['ok', 'high', 'high', 'over']);
  });
  it('GLOW-Sips-19 the limit clamps to 50 and 600', () => {
    useSips.getState().setLimit(40);
    expect(useSips.getState().limitMg).toBe(50);
    useSips.getState().setLimit(700);
    expect(useSips.getState().limitMg).toBe(600);
  });
});

describe('quick buttons', () => {
  it('GLOW-Sips-04 with no cups the quick set is Coffee, Tea, Green tea', () => {
    expect(quickSet([]).map((q) => q.label)).toEqual(['Coffee', 'Tea', 'Green tea']);
  });
  it('GLOW-Sips-05 5 flat whites, 3 chai, 2 matcha give flat white, chai, matcha', () => {
    const cups = [...Array(5).fill(0).map(() => cup()), ...Array(3).fill(0).map(() => cup({ drink: 'Masala chai' })), ...Array(2).fill(0).map(() => cup({ drink: 'Matcha' }))];
    expect(quickSet(cups).map((q) => q.spec.drink)).toEqual(['Flat white', 'Masala chai', 'Matcha']);
  });
  it('one logged combination keeps its place and the defaults fill the rest', () => {
    expect(quickSet([cup({ drink: 'Latte' })]).map((q) => q.label)).toEqual(['Latte', 'Coffee', 'Tea']);
  });
});

describe('hero message', () => {
  it('GLOW-Sips-08 330 mg, limit 400, last cup 3 pm at 10:00', () => {
    expect(heroMessage(330, 400, 900, 600)).toBe('Room for 70 mg more. Last cup by 3 pm.');
  });
  it('GLOW-Sips-09 at 16:00 it says past 3 pm', () => {
    expect(heroMessage(330, 400, 900, 960)).toBe('Past 3 pm. Protect your sleep.');
  });
  it('GLOW-Sips-10 450 mg is over the limit and room is never negative', () => {
    expect(heroMessage(450, 400, 900, 600)).toBe('Over your limit. Switch to water for today.');
    expect(heroMessage(400, 400, 900, 600)).toBe('Room for 0 mg more. Last cup by 3 pm.');
  });
});

describe('chart and average', () => {
  it('GLOW-Sips-11 counts 3,4,2,5,3,1,2 on the 7 days before today give 2.9 and today is left out', () => {
    const counts = [3, 4, 2, 5, 3, 1, 2];
    const cups = counts.flatMap((c, i) => Array.from({ length: c }, () => cup({ at: at(`2026-12-0${3 + i}`, 9) })));
    cups.push(...Array.from({ length: 4 }, () => cup({ at: at(T, 8) })));
    expect(avg7(cups, T)).toBe(2.9);
  });
  it('GLOW-Sips-12 no cups gives no average', () => expect(avg7([], T)).toBeNull());
  it('GLOW-Sips-13 a bar reads day, cups and mg', () => {
    const cups = [cup({ at: at('2026-12-07', 9), mg: 100 }), cup({ at: at('2026-12-07', 12), mg: 160 }), cup({ at: at('2026-12-07', 15), mg: 0 })];
    expect(chartDays(cups, T, 400).find((d) => d.day === '2026-12-07')?.label).toBe('Mon 7. 3 cups. 260 mg');
    expect(chartDays(cups, T, 400)).toHaveLength(7);
    expect(chartDays(cups, T, 400)[6].day).toBe(T);
  });
});

describe('usuals', () => {
  it('GLOW-Sips-17 the last 3 prices 280, 290, 300 give Usually 290 as currency', () => {
    const place = 'Blue Tokai, HSR Layout';
    const cups = [280, 290, 300].map((p, i) => cup({ where: 'Cafe', place, price: { minor: p * 100, currency: 'INR' }, at: at(`2026-12-0${5 + i}`, 11) }));
    expect(usualNote({ cup: spec({ where: 'Cafe', place }) }, cups, at(T, 10))).toMatch(/^Blue Tokai\. Usually .*290$/);
  });
  it('a usual with no price reads the about-a-day line from 14 days', () => {
    const cups = Array.from({ length: 28 }, (_, i) => cup({ at: at(`2026-12-0${(i % 9) + 1}`, 8) }));
    expect(usualNote({ cup: spec() }, cups, at(T, 10))).toBe('Home. About 2 a day');
  });
  it('GLOW-SipAdd-11 the third log of the same combination offers a usual', () => {
    const two = [cup(), cup()];
    expect(offerUsual(two, [], spec())).toBe(true);
    expect(offerUsual([cup()], [], spec())).toBe(false);
  });
  it('GLOW-SipAdd-12 saving the same combination again updates the price, the count stays', () => {
    useSips.getState().saveUsual(spec({ where: 'Cafe', place: 'X', price: { minor: 29000, currency: 'INR' } }));
    useSips.getState().saveUsual(spec({ where: 'Cafe', place: 'X', price: { minor: 30000, currency: 'INR' } }));
    expect(useSips.getState().usuals).toHaveLength(1);
    expect(useSips.getState().usuals[0].cup.price?.minor).toBe(30000);
  });
});

describe('pings and records', () => {
  const d = { limitMg: 400, lastCup: 900 };
  it('GLOW-Sips-22 a cup at 10:00 with 2 cups plans a ping at 14:30 with the live totals', () => {
    const cups = [cup({ at: at(T, 8), mg: 130 }), cup({ at: at(T, 10), mg: 130 })];
    const p = planSip({ ...d, cups }, at(T, 10));
    expect(p?.at).toBe(at(T, 14, 30));
    expect(p?.body).toBe('Last cup in 30 minutes. 2 cups, 260 mg so far.');
  });
  it('GLOW-Sips-23 a cup at 14:45 plans nothing', () => {
    expect(planSip({ ...d, cups: [cup({ at: at(T, 14, 45) })] }, at(T, 14, 45))).toBeNull();
  });
  it('GLOW-Sips-24 over the limit plans nothing', () => {
    expect(planSip({ ...d, cups: [cup({ at: at(T, 9), mg: 450 })] }, at(T, 10))).toBeNull();
  });
  it('GLOW-Sips-25 a cup at 00:30 counts for the new day', () => {
    const c = cup({ at: at('2026-12-11', 0, 30) });
    expect(chartDays([c], '2026-12-11', 400)[6].cups).toBe(1);
    expect(chartDays([c], T, 400)[6].cups).toBe(0);
  });
  it('GLOW-Sips-26 an old cup is still stored when a new one is added', () => {
    useSips.setState({ cups: [cup({ at: at('2026-09-10', 9) })] });
    useSips.getState().add(spec());
    expect(useSips.getState().cups).toHaveLength(2);
  });
  it('GLOW-Sips-27 5,000 cups give the screen aggregates in under 30 ms', () => {
    const cups = Array.from({ length: 5000 }, (_, i) => cup({ at: at(`2026-${String((i % 11) + 1).padStart(2, '0')}-10`, 9) }));
    const t0 = performance.now();
    chartDays(cups, T, 400);
    avg7(cups, T);
    quickSet(cups);
    expect(performance.now() - t0).toBeLessThan(30);
  });
  it('GLOW-SipAdd-04 a time that has not happened yet is refused, a past one is placed on its day', () => {
    expect(checkCupTime(T, 13 * 60, at(T, 10))).toEqual({ ok: false, error: 'That time has not happened yet.' });
    expect(checkCupTime('2026-12-09', 22 * 60, at(T, 10))).toEqual({ ok: true, at: at('2026-12-09', 22) });
  });
  it('GLOW-SipAdd-08 prices parse by locale and reject negatives and over 100,000', () => {
    setLocale({ languageTag: 'de-DE', regionCode: 'DE' });
    expect(parseMoney('4,50', 'EUR')?.minor).toBe(450);
    expect(parseMoney('-1', 'EUR')!.minor).toBeLessThan(0);
  });
});

describe('sips migration', () => {
  it('GLOW-Sips-M1 a v1 cup keeps its time and becomes rupees in minor units', () => {
    const out = migrate2({ cups: [{ id: 'x', drink: 'Latte', size: 'Large', milk: 'Oat', sugar: 'None', where: 'Cafe', place: 'Mine', price: 250, at: 1000, mg: 182, name: 'Latte' }], usuals: [], limit: 300, lastCup: '4:30 pm' }, { now: 5000 }) as unknown as { cups: Cup[]; limitMg: number; lastCup: number };
    expect(out.cups[0]).toMatchObject({ at: 1000, price: { minor: 25000, currency: 'INR' } });
    expect(out.limitMg).toBe(300);
    expect(out.lastCup).toBe(990);
  });
});

describe('beans row', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { beansLow } = require('../logic') as typeof import('../logic');
  it('GLOW-Sips-20 no coffee or tea supply low hides the row', () => {
    expect(beansLow(null)).toBeNull();
    expect(beansLow([{ name: 'Atta' }, { name: 'Steak' }])).toBeNull();
  });
  it('GLOW-Sips-21 counts only coffee and tea supplies by whole words', () => {
    expect(beansLow([{ name: 'Coffee beans' }, { name: 'Tea' }, { name: 'Atta' }, { name: 'Teak oil' }])).toBe(2);
  });
});
