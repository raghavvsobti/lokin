import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { createStarterFasts } from '../actions';
import { fromV1, seed, useCalendar } from '../store';
import { EKADASHI, PURNIMA } from '../store';
import '../selectors';

const NOW = Date.UTC(2026, 11, 10, 6, 30, 0);
beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T12:00:00', 'Asia/Kolkata');
});

const v1Flight = { id: 'flight-mumbai', kind: 'Flight', title: 'Flight to Mumbai', date: '2026-12-14', time: 440, repeat: 'Never', remind: 'Evening before', attach: 'Ticket', notifId: 'x' };
const v1Holiday = { id: 'office-holiday', kind: 'Day off', title: 'Office holiday', date: '2026-12-25', time: null, repeat: 'Never', remind: 'None', attach: 'None' };
const v1Eka = { id: 'ekadashi', name: 'Ekadashi', basis: EKADASHI, repeats: 'Every Ekadashi', have: 'Fruit', remind: 'The evening before', needsConfirm: true, confirmed: [], moved: {}, notifIds: { '2026-12-20': 'n1' } };
const v1Pur = { id: 'purnima', name: 'Purnima', basis: PURNIMA, repeats: 'Every Purnima', have: 'Fruit', meal: 'One meal after moonrise', remind: 'The evening before', needsConfirm: false, confirmed: [], moved: {}, notifIds: {} };

describe('calendar v1 to v2 (D6, D39)', () => {
  it('PLATFORM-Store-02 the sample events and fasts nobody touched go', () => {
    const out = fromV1({ events: [v1Flight, v1Holiday], fasts: [v1Eka, v1Pur], meds: [{ name: 'Vitamin D', when: 'after dinner' }] } as never, NOW);
    expect(out).toEqual({ events: [], fasts: [], fastDates: [] });
  });

  it('keeps a sample event the user changed, with its id, and drops the ticket flag', () => {
    const out = fromV1({ events: [{ ...v1Flight, time: 500 }, v1Holiday], fasts: [] } as never, NOW);
    expect(out.events).toHaveLength(1);
    expect(out.events[0]).toMatchObject({ id: 'flight-mumbai', kind: 'Flight', time: 500, tz: null, vaultDocId: null, exdates: [], deletedAt: null, createdAt: NOW });
  });

  it('keeps the events the user made, with repeat, remind and time', () => {
    const mine = { id: 'abc', kind: 'Plan', title: 'Movie', date: '2027-01-02', time: null, repeat: 'Every week', remind: 'Morning of', attach: 'None' };
    expect(fromV1({ events: [mine], fasts: [] } as never, NOW).events[0]).toMatchObject({ id: 'abc', title: 'Movie', time: null, repeat: 'Every week', remind: 'Morning of' });
  });

  it('turns confirmed and moved dates into FastDate records and keeps the weekday rule on Monday = 0', () => {
    const eka = { ...v1Eka, confirmed: ['2026-12-20', '2026-12-22'], moved: { '2026-12-21': '2026-12-22' } };
    const sunday = { id: 'sun', name: 'Sunday', basis: { type: 'weekday', day: 0 }, have: 'Water', remind: 'None', confirmed: [], moved: {} };
    const out = fromV1({ events: [], fasts: [eka, sunday] } as never, NOW);
    expect(out.fasts.map((f) => [f.id, f.remind])).toEqual([['ekadashi', true], ['sun', false]]);
    expect(out.fasts[1]!.basis).toEqual({ type: 'weekday', day: 6 });
    const dates = out.fastDates.map((d) => [d.computed, d.date, d.confirmedAt != null]).sort();
    expect(dates).toEqual([['2026-12-20', '2026-12-20', true], ['2026-12-21', '2026-12-22', true]]);
  });

  it('keeps an unconfirmed move, a changed meal and a kept Purnima meal text', () => {
    const out = fromV1({ events: [], fasts: [{ ...v1Pur, have: 'Water' }, { ...v1Eka, moved: { '2026-12-20': '2026-12-21' } }] } as never, NOW);
    expect(out.fasts).toHaveLength(2);
    expect(out.fasts[0]).toMatchObject({ id: 'purnima', have: 'Water', meal: 'One meal after moonrise' });
    expect(out.fastDates[0]).toMatchObject({ computed: '2026-12-20', date: '2026-12-21', confirmedAt: null });
  });

  it('survives garbage rows', () => {
    expect(fromV1({ events: [null, { id: 5 }], fasts: [undefined] } as never, NOW)).toEqual({ events: [], fasts: [], fastDates: [] });
  });
});

describe('calendar store', () => {
  it('SQUAD-Calendar-02 a fresh install has no events and no fasts', () => {
    expect(useCalendar.getState()).toMatchObject({ events: [], fasts: [], fastDates: [] });
  });

  it('the seed has the artboard flight with a ticket and the office holiday, relative to now', () => {
    const s = seed(NOW);
    expect(s.events.map((e) => [e.title, e.date, e.vaultDocId])).toEqual([['Flight to Mumbai', '2026-12-14', 'seed:vault:ticket'], ['Office holiday', '2026-12-25', null]]);
    expect(s.fasts.map((f) => f.name)).toEqual(['Ekadashi', 'Purnima']);
  });

  it('adds, edits, deletes and restores an event, and skips a day', () => {
    const { addEvent, updateEvent, deleteEvent, restoreEvent, skipDay, unskipDay } = useCalendar.getState();
    const id = addEvent({ kind: 'Plan', title: ' Dentist ', date: '2026-12-14', repeat: 'Every week' });
    expect(useCalendar.getState().events[0]).toMatchObject({ title: 'Dentist', time: null, remind: 'None', exdates: [] });
    updateEvent(id, { time: 540 });
    skipDay(id, '2026-12-21');
    skipDay(id, '2026-12-21');
    expect(useCalendar.getState().events[0]!.exdates).toEqual(['2026-12-21']);
    unskipDay(id, '2026-12-21');
    expect(useCalendar.getState().events[0]!.exdates).toEqual([]);
    deleteEvent(id);
    expect(stat('calendar.eventsOn', '2026-12-14')).toEqual([]);
    restoreEvent(id);
    expect(stat('calendar.eventsOn', '2026-12-14')).toHaveLength(1);
  });

  it('confirm and move write one FastDate per computed date', () => {
    const s = useCalendar.getState();
    const id = s.addFast({ name: 'Ekadashi', basis: EKADASHI });
    s.confirmFast(id, '2026-12-20');
    s.moveFast(id, '2026-12-20', '2026-12-21');
    expect(useCalendar.getState().fastDates).toHaveLength(1);
    expect(useCalendar.getState().fastDates[0]).toMatchObject({ ruleId: id, computed: '2026-12-20', date: '2026-12-21' });
    expect(useCalendar.getState().fastDates[0]!.confirmedAt).not.toBeNull();
  });

  it('a series with a thousand exdates stops at 500', () => {
    const s = useCalendar.getState();
    const id = s.addEvent({ kind: 'Plan', title: 'Daily', date: '2026-01-01', repeat: 'Every day' });
    for (let i = 0; i < 520; i++) s.skipDay(id, atMin('2026-01-01', 0).toString() + i);
    expect(useCalendar.getState().events[0]!.exdates).toHaveLength(500);
  });
});

describe('calendar stats', () => {
  it('calendar.nextEvent skips an event whose time has passed today', () => {
    const s = useCalendar.getState();
    s.addEvent({ kind: 'Plan', title: 'Earlier', date: '2026-12-10', time: 600 });
    s.addEvent({ kind: 'Plan', title: 'Later', date: '2026-12-10', time: 1020 });
    s.addEvent({ kind: 'Plan', title: 'Tomorrow', date: '2026-12-11', time: 60 });
    expect(stat('calendar.nextEvent')?.title).toBe('Later');
  });

  it('calendar.nextEvent is null with nothing planned', () => {
    expect(stat('calendar.nextEvent')).toBeNull();
  });

  it('isDayOff and holidaysOn follow Day off events, including repeating ones', () => {
    useCalendar.getState().addEvent({ kind: 'Day off', title: 'Rest', date: '2026-12-13', repeat: 'Every week' });
    expect(stat('calendar.isDayOff', '2026-12-20')).toBe(true);
    expect(stat('calendar.isDayOff', '2026-12-21')).toBe(false);
    expect(stat('calendar.holidaysOn', '2026-12-27')).toHaveLength(1);
  });

  it('calendar.fastOn names the fast and what you have on that day, null on other days', () => {
    const id = useCalendar.getState().addFast({ name: 'Sunday fast', basis: { type: 'weekday', day: 6 }, have: 'Water' });
    expect(stat('calendar.fastOn', '2026-12-20')).toEqual({ ruleId: id, name: 'Sunday fast', have: 'Water', confirmed: true });
    expect(stat('calendar.fastOn', '2026-12-21')).toBeNull();
  });
});

describe('starter fasts (Setup asks "Do you keep fasts?")', () => {
  it('SQUAD-Fast-21 the answer Ekadashi makes one Ekadashi rule, once', () => {
    expect(createStarterFasts(['Ekadashi'])).toHaveLength(1);
    expect(createStarterFasts(['Ekadashi'])).toHaveLength(0);
    expect(useCalendar.getState().fasts.map((f) => f.name)).toEqual(['Ekadashi']);
  });

  it('Purnima, Amavasya and a weekday each make a rule, and none makes nothing', () => {
    createStarterFasts(['Purnima', 'Amavasya', { weekday: 3 }]);
    expect(useCalendar.getState().fasts.map((f) => f.name)).toEqual(['Purnima', 'Amavasya', 'Thursday']);
    registry.resetAll();
    expect(createStarterFasts([])).toEqual([]);
  });
});
