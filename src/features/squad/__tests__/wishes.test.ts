import { defaultWish, rewrite, wishOf } from '../logic';

describe('birthday wishes', () => {
  it('SQUAD-Wish-60 a family wish uses what you call them and carries emoji', () => {
    expect(defaultWish({ name: 'Kuber Sharma', rel: 'Family', callAs: 'Kuber bhaiya' })).toBe('Wish you a very happy birthday Kuber bhaiya. May God bless you always ❤️🥳');
  });

  it('SQUAD-Wish-61 without a call name the wish uses the first name', () => {
    expect(defaultWish({ name: 'Rohan Mehta', rel: 'Friend' })).toBe('Happy birthday Rohan 🥳 Have the best year yet. Party soon 🎉');
  });

  it('SQUAD-Wish-62 Another wish cycles through the set for that relationship and comes back round', () => {
    const p = { name: 'Asha', rel: 'Relative' as const, callAs: 'Asha didi' };
    const seen = new Set<string>();
    let w = wishOf(p);
    for (let i = 0; i < 3; i++) { seen.add(w); w = rewrite({ ...p, wish: w }); }
    expect(seen.size).toBe(3);
    expect(w).toBe(wishOf(p));
    for (const s of seen) expect(s).toMatch(/Asha didi/);
    for (const s of seen) expect(s).toMatch(/\p{Extended_Pictographic}/u);
  });

  it('SQUAD-Wish-63 a wish you typed yourself wins', () => {
    expect(wishOf({ name: 'Rohan', rel: 'Friend', wish: 'HBD bro' })).toBe('HBD bro');
  });
});
