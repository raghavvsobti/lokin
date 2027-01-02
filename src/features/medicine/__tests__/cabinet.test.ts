// The Med kit as a cabinet of a hundred: uses, filters, order and search. Nothing here invents a use or a match.
import { makeMed } from '../../../../test/factories';
import { useTestClock } from '../../../../test/clock';
import { allUses, blocks, flagCounts, hasFlag, isNarrowed, matchedIngredient, peek, purposeText, sameName, searchScore, spokenExpiry, usesOf, type Query } from '../cabinet';

const T = '2026-12-10';
beforeEach(() => { useTestClock('2026-12-10T10:00', 'UTC'); });
const view = (p: Partial<Query> = {}): Query => ({ q: '', use: null, flag: null, sort: 'attention', ...p });
const names = (meds: ReturnType<typeof makeMed>[], p: Partial<Query> = {}) => blocks(meds, view(p), T).flatMap((b) => b.meds.map((m) => m.name));

describe('uses in the user words', () => {
  it('GLOW-Medicine-40 capitals are made quiet for show, short forms and names keep theirs', () => {
    expect(purposeText('FEVER, HANGOVER')).toBe('fever, hangover');
    expect(purposeText('ACIDITY, GAS, STOMACH PAIN')).toBe('acidity, gas, stomach pain');
    expect(purposeText('Fever and pain')).toBe('fever and pain');
    expect(purposeText('Vitamin D')).toBe('Vitamin D');
    expect(purposeText('ORS')).toBe('ORS');
  });

  it('GLOW-Medicine-41 one purpose line splits into its uses, and the same use in any case counts once', () => {
    expect(usesOf('Fever and pain').map((u) => u.label)).toEqual(['Fever', 'Pain']);
    expect(usesOf('FEVER, fever / Cold.').map((u) => u.key)).toEqual(['fever', 'cold']);
    expect(usesOf('')).toEqual([]);
    expect(usesOf('Dandruff').map((u) => u.label)).toEqual(['Dandruff']);
    const meds = [makeMed({ purpose: 'FEVER' }), makeMed({ purpose: 'fever, headache' }), makeMed({ purpose: 'Cuts' })];
    expect(allUses(meds)).toEqual([{ key: 'fever', label: 'Fever', n: 2 }, { key: 'cuts', label: 'Cuts', n: 1 }, { key: 'headache', label: 'Headache', n: 1 }]);
  });
});

describe('filters', () => {
  it('GLOW-Medicine-42 one medicine can be expired and running low; empty filters are left out', () => {
    const m = makeMed({ expiry: '2026-12-01', stock: 1 });
    expect([hasFlag(m, 'expired', T), hasFlag(m, 'low', T), hasFlag(m, 'soon', T)]).toEqual([true, true, false]);
    expect(flagCounts([m, makeMed({ expiry: '2028-01-31' })], T).map((f) => [f.key, f.n])).toEqual([['expired', 1], ['low', 1]]);
  });

  it('GLOW-Medicine-43 a use and a filter work together', () => {
    const meds = [makeMed({ name: 'A', purpose: 'Fever', expiry: '2026-12-01' }), makeMed({ name: 'B', purpose: 'Fever', expiry: '2028-01-31' }), makeMed({ name: 'C', purpose: 'Cuts', expiry: '2026-12-01' })];
    expect(names(meds, { use: 'fever', flag: 'expired' })).toEqual(['A']);
    expect(isNarrowed(view({ q: '  ' }))).toBe(false);
    expect(isNarrowed(view({ use: 'fever' }))).toBe(true);
  });
});

describe('order', () => {
  const meds = [
    makeMed({ name: 'zinc', expiry: '2028-01-31', createdAt: 3 }), makeMed({ name: 'Aspirin', expiry: null, createdAt: 2 }),
    makeMed({ name: 'Old B', expiry: '2026-11-30', createdAt: 1 }), makeMed({ name: 'Old A', expiry: '2026-12-20', createdAt: 4 }), makeMed({ name: 'Low', expiry: '2028-01-31', stock: 2, createdAt: 5 }),
  ];
  it('GLOW-Medicine-44 the usual order is the three sections, soonest expiry first, then names A to Z', () => {
    expect(blocks(meds, view(), T).map((b) => [b.title, b.meds.map((m) => m.name)])).toEqual([
      ['Expired or expiring', ['Old B', 'Old A']], ['Running low', ['Low']], ['In date', ['Aspirin', 'zinc']],
    ]);
  });
  it('GLOW-Medicine-51 a finished course in the first section is named in its heading', () => {
    const done = makeMed({ name: 'Done', expiry: '2028-01-31', prescribed: true, course: { startsOn: '2026-11-20', endsOn: '2026-12-03' } });
    expect(blocks([...meds, done], view(), T)[0].title).toBe('Expired, expiring or course over');
  });
  it('GLOW-Medicine-45 name, expiry (no date last) and newest', () => {
    expect(names(meds, { sort: 'name' })).toEqual(['Aspirin', 'Low', 'Old A', 'Old B', 'zinc']);
    expect(names(meds, { sort: 'expiry' })).toEqual(['Old B', 'Old A', 'Low', 'zinc', 'Aspirin']);
    expect(names(meds, { sort: 'added' })[0]).toBe('Low');
  });
  it('GLOW-Medicine-46 under a use, expired ones go last', () => {
    expect(names([makeMed({ name: 'A', purpose: 'Fever', expiry: '2026-12-01' }), makeMed({ name: 'B', purpose: 'Fever' })], { use: 'fever' })).toEqual(['B', 'A']);
  });
  it('GLOW-Medicine-47 a long "Expired or expiring" shows four, and never hides just one', () => {
    const block = (n: number) => ({ key: 'replace' as const, title: 'Expired or expiring', meds: Array.from({ length: n }, () => makeMed()) });
    expect(peek(block(5), false)).toMatchObject({ more: 0 });
    expect(peek(block(9), false).shown).toHaveLength(4);
    expect(peek(block(9), false).more).toBe(5);
    expect(peek(block(9), true).more).toBe(0);
    expect(peek({ ...block(90), key: 'fine' }, false).more).toBe(0);
  });
});

describe('search', () => {
  const meds = [
    makeMed({ name: 'Calpol', purpose: 'Fever', ingredients: ['paracetamol'] }), makeMed({ name: 'Paracetamol', purpose: 'FEVER' }),
    makeMed({ name: 'Crème Écran', purpose: 'Sunburn' }), makeMed({ name: 'Feverfew tea', purpose: 'Sleep' }),
  ];
  it('GLOW-Medicine-48 name beats use beats ingredient, case and accents do not matter, every word must match', () => {
    expect(names(meds, { q: 'PARA' })).toEqual(['Paracetamol', 'Calpol']);
    expect(names(meds, { q: 'fever' })[0]).toBe('Feverfew tea');
    expect(names(meds, { q: 'creme ecran' })).toEqual(['Crème Écran']);
    expect(names(meds, { q: 'fever calpol' })).toEqual(['Calpol']);
    expect(names(meds, { q: 'zzz' })).toEqual([]);
    expect(searchScore(meds[0], ' ')).toBe(0);
  });
  it('GLOW-Medicine-49 a match by ingredient says so', () => {
    expect(matchedIngredient(meds[0], 'parac')).toBe('paracetamol');
    expect(matchedIngredient(meds[1], 'parac')).toBeNull();
    expect(matchedIngredient(meds[0], 'fever')).toBeNull();
  });
});

describe('small parts', () => {
  it('GLOW-Medicine-50 a row is read with its expiry in words', () => {
    expect(spokenExpiry(makeMed({ expiry: '2026-12-22' }), T)).toBe('Expires in 12 days');
    expect(spokenExpiry(makeMed({ expiry: '2028-02-29', expiryPrecision: 'month' }), T)).toBe('Expires Feb 2028');
    expect(spokenExpiry(makeMed({ expiry: null }), T)).toBe('No expiry date');
  });
  it('GLOW-MedAdd-50 the same name is found in any case, never itself and never a deleted one', () => {
    const a = makeMed({ name: 'Adol' });
    expect(sameName([a], ' ADOL ')?.id).toBe(a.id);
    expect(sameName([a], 'Adol', a.id)).toBeNull();
    expect(sameName([{ ...a, deletedAt: 1 }], 'Adol')).toBeNull();
    expect(sameName([a], '')).toBeNull();
  });
});
