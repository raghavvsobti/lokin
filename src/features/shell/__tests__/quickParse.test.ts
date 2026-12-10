import { useTestClock } from '../../../../test/clock';
import { destination, parse, validate, type QuickCtx } from '../quickParse';

const habits = [{ id: 'h1', name: 'Gym', short: 'Gym' }, { id: 'h2', name: 'Meditation', short: 'Zen' }];
const people = [{ id: 'p1', name: 'Mum' }, { id: 'p2', name: 'Sam Lee' }, { id: 'p3', name: 'Sam Roy' }, { id: 'p4', name: 'José Diaz' }];
let ctx: QuickCtx;

beforeEach(() => {
  const at = useTestClock('2026-12-10T10:00');
  ctx = { habits, people, glassMl: 250, bottleMl: 1000, now: at };
});

const kindOf = (t: string) => parse(t, ctx).intent?.kind;
const run = (t: string) => parse(t, ctx).intent;

describe('quick add grammar', () => {
  const table: [string, string][] = [
    ['drank 500 ml', 'water'], ['drank 1 l', 'water'], ['drank 2 glasses', 'water'], ['drank a glass', 'water'], ['had 1 bottle', 'water'],
    ['drank half a litre', 'water'], ['water 300 ml', 'water'], ['drank 0.5 litres of water', 'water'], ['Drank 750 ML', 'water'], ['drink two glasses of water', 'water'],
    ['spoke to Mum', 'squad'], ['talked with mum', 'squad'], ['called Mum', 'squad'], ['spoke to Sam', 'squad'], ['spoke to Jose', 'squad'], ['spoke to Sam Lee', 'squad'],
    ['spoke to Zed', 'note'], ['called Zed', 'note'],
    ['ate out, pizza', 'food'], ['ate in: dal rice', 'food'], ['ate out', 'food'], ['ate pasta', 'food'], ['Ate in, salad', 'food'],
    ['buy milk', 'shopping'], ['get eggs', 'shopping'], ['need rice', 'shopping'], ['Buy 2 kg onions', 'shopping'],
    ['idea: family quiz', 'idea'], ['idea family quiz', 'idea'], ['Idea - trip', 'idea'],
    ['gym done', 'habit'], ['gym finished', 'habit'], ['did gym', 'habit'], ['meditation done', 'habit'], ['zen done', 'habit'], ['med done', 'habit'], ['done with gym', 'habit'],
    ['g done', 'note'], ['yoga done', 'note'], ['gy done', 'note'],
    ['remind me to call mum at 5 pm', 'remind'], ['remind me to stretch in 30 minutes', 'remind'], ['remind me to pay rent tomorrow', 'remind'],
    ['remind me to call mum', 'remind'], ['REMIND ME TO CALL MUM AT 5 PM', 'remind'], ['remind me to stretch in 2 hours', 'remind'], ['remind me to stretch in an hour', 'remind'],
    ['remind me to go at 17:30', 'remind'], ['remind me to go at 9am tomorrow', 'remind'],
    ['hello there', 'note'], ['what a day', 'note'], ['🙂 good day', 'note'], ["it's fine", 'note'],
    ['drank lots', 'note'], ['remind', 'note'], ['spoke', 'note'], ['ate', 'note'], ['buy', 'note'], ['idea', 'note'],
    ['  drank   500   ml ', 'water'], ['drank 1,5 l', 'water'],
  ];
  it('START-QuickAdd-01 reads every phrase of the table', () => {
    expect(table.length).toBeGreaterThanOrEqual(60);
    const wrong = table.filter(([t, k]) => kindOf(t) !== k).map(([t, k]) => `${t} => ${kindOf(t)} (wanted ${k})`);
    expect(wrong).toEqual([]);
  });

  it('START-QuickAdd-02 refuses more than 3 L at once', () => {
    const i = run('drank 99999 ml')!;
    expect(validate(i)).toBe('That is a lot. Max 3 L at a time.');
    expect(validate(run('drank 3 l')!)).toBeNull();
  });

  it('START-QuickAdd-03 refuses zero water', () => {
    expect(validate(run('drank 0 ml')!)).not.toBeNull();
  });

  it('START-QuickAdd-04 rejects a time that does not exist', () => {
    expect(parse('remind me to call mum at 25', ctx)).toEqual({ intent: null, error: 'That time does not exist.' });
    expect(parse('remind me to call mum at 5:75', ctx).error).toBe('That time does not exist.');
    expect(parse('remind me to call mum at 13 pm', ctx).error).toBe('That time does not exist.');
  });

  it('START-QuickAdd-05 adds minutes to now', () => {
    const i = run('remind me to stretch in 30 minutes');
    expect(i).toMatchObject({ kind: 'remind', text: 'Stretch', at: ctx.now + 30 * 60_000 });
  });

  it('START-QuickAdd-17 reads a decimal comma', () => {
    expect(run('drank 1,5 l')).toEqual({ kind: 'water', ml: 1500 });
  });

  it('START-QuickAdd-20 works out the date from the moment it is read', () => {
    const before = run('remind me to call mum at 5 pm') as { at: number };
    const later = useTestClock('2026-12-11T00:10');
    const after = parse('remind me to call mum at 5 pm', { ...ctx, now: later }).intent as { at: number };
    expect(after.at - before.at).toBe(24 * 3600_000);
  });

  it('START-QuickAdd-16 does not match a habit on a prefix under 3 characters', () => {
    expect(run('g done')).toMatchObject({ kind: 'note', reason: 'no-habit', missing: 'g' });
    expect(run('gym done')).toMatchObject({ kind: 'habit', habitId: 'h1' });
  });

  it('says where each phrase goes, honestly', () => {
    expect(destination(run('spoke to Sam')!, ctx.now)).toBe('Squad, which Sam?');
    expect(destination(run('spoke to Zed')!, ctx.now)).toBe('Notes (no Zed in Squad)');
    expect(destination(run('yoga done')!, ctx.now)).toBe('Notes (no habit called yoga)');
    expect(destination(run('ate out, pizza')!, ctx.now, { replaces: 'Lunch' })).toBe('Food, replaces lunch');
    expect(destination(run('remind me to call mum')!, ctx.now)).toBe('Reminders, tomorrow 9:00 am'.replace('tomorrow', 'tomorrow'));
  });

  it('an unset time picks 9:00 today when it is still ahead', () => {
    const early = useTestClock('2026-12-10T07:00');
    const i = parse('remind me to call mum', { ...ctx, now: early }).intent!;
    expect(destination(i, early)).toBe('Reminders, today 9:00 am');
  });
});
