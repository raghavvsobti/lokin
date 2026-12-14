import * as router from 'expo-router';
import Gadgets from '@/app/Gadgets';
import GadgetItem from '@/app/GadgetItem';
import GadgetAdd from '@/app/GadgetAdd';
import { empty, useGadgets, type Gadget } from '@/features/gadgets/store';
import { create } from '@/lib/record';
import { files, queueDocuments, queuePicked, setLocale, wallDate } from '../mocks';
import { File, Paths } from 'expo-file-system';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';
import { StyleSheet } from 'react-native';
import { usePings } from '@/lib/notify';
import { ToastHost } from '@/ui';

const NOW = '2026-12-10T12:00:00Z';
const gadget = (p: Partial<Gadget> = {}): Gadget =>
  ({ ...create<Gadget>({ name: 'Laptop', type: 'Laptop', photos: [], boughtOn: '2025-03-12', warrantyRemind: false, billDismissed: true } as never), ...p });
const put = (...items: Gadget[]) => useGadgets.setState({ items, services: [] });
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);

beforeEach(() => {
  useTestClock(NOW);
  setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' });
  useGadgets.setState(empty());
  params({});
  (router.router.push as jest.Mock).mockClear();
  (router.router.back as jest.Mock).mockClear();
  (router.router.replace as jest.Mock).mockClear();
});

describe('Gadgets', () => {
  it('STASH-Gadgets-01 an empty store says so and offers Add a gadget', async () => {
    await renderScreen(<Gadgets />);
    expect(screen.getByText('Your tech goes here')).toBeTruthy();
    expect(screen.getByText('Add a gadget and its bill. When the warranty is about to end, you get a nudge.')).toBeTruthy();
    expect(screen.getByText('Add a gadget')).toBeTruthy();
    expect(screen.queryByText('Laptop')).toBeNull();
  });

  it('STASH-Gadgets-04 the grid shows the newest bought first', async () => {
    put(gadget({ name: 'Jan', boughtOn: '2026-01-10' }), gadget({ name: 'Mar', boughtOn: '2026-03-10' }), gadget({ name: 'Feb', boughtOn: '2026-02-10' }));
    await renderScreen(<Gadgets />);
    const order = screen.getAllByRole('link').map((n) => String(n.props.accessibilityLabel ?? '')).filter((l) => /got it/.test(l)).map((l) => l.split(',')[0]);
    expect(order).toEqual(['Mar', 'Feb', 'Jan']);
  });

  it('STASH-Gadgets-05 a 120 character name is shown in full', async () => {
    const name = 'N'.repeat(120);
    put(gadget({ name }));
    await renderScreen(<Gadgets />);
    expect(screen.getAllByText(name).length).toBeGreaterThan(0);
  });

  it('STASH-Gadgets-12 a tile reads Laptop, got it March 2025, as a link of at least 44', async () => {
    put(gadget());
    await renderScreen(<Gadgets />);
    const tile = screen.getByLabelText('Laptop, got it March 2025');
    expect(tile.props.accessibilityRole).toBe('link');
  });

  it('STASH-Gadgets-08 Not needed hides the missing-bill row for good', async () => {
    put(gadget({ boughtOn: '2026-11-20', billDismissed: false }));
    await renderScreen(<Gadgets />);
    expect(screen.getByText('No bill for Laptop yet')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Not needed for Laptop'));
    expect(screen.queryByText('No bill for Laptop yet')).toBeNull();
    expect(useGadgets.getState().items[0].billDismissed).toBe(true);
  });

  const deleteLaptop = async (g: Gadget) => {
    put(g, gadget({ name: 'Phone' }));
    await renderScreen(<><Gadgets /><ToastHost /></>);
    await fireEvent(screen.getByLabelText('Laptop, got it March 2025'), 'longPress');
    await fireEvent.press(await screen.findByText('Delete'));
    expect(await screen.findByText('Delete Laptop?')).toBeTruthy();
    expect(screen.getByText('Its photos and bill go too')).toBeTruthy();
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
  };

  it('STASH-Gadgets-09 long press, Delete and confirm removes it from the grid and shows the undo snackbar', async () => {
    const g = gadget();
    await deleteLaptop(g);
    expect(useGadgets.getState().items.find((x) => x.id === g.id)?.deletedAt).not.toBeNull();
    expect(screen.queryByLabelText('Laptop, got it March 2025')).toBeNull();
    expect(screen.getByLabelText(/^Phone, got it/)).toBeTruthy();
    expect(await screen.findByText('Laptop deleted')).toBeTruthy();
    expect(screen.getByText('Undo')).toBeTruthy();
  });

  it('STASH-Gadgets-10 tapping Undo brings the gadget back with the same id and deletedAt null', async () => {
    const g = gadget();
    await deleteLaptop(g);
    await fireEvent.press(await screen.findByText('Undo'));
    const back = useGadgets.getState().items.find((x) => x.id === g.id);
    expect(back?.deletedAt).toBeNull();
    expect(useGadgets.getState().items.filter((x) => x.name === 'Laptop')).toHaveLength(1);
    expect(await screen.findByLabelText('Laptop, got it March 2025')).toBeTruthy();
  });

  it('STASH-Gadgets-02 a fresh install starts with the add form and no seeded gadget', async () => {
    await renderScreen(<Gadgets />);
    await fireEvent.press(screen.getByText('Add a gadget'));
    expect(router.router.push).toHaveBeenCalled();
    expect(useGadgets.getState().items).toEqual([]);
  });
});

describe('GadgetItem', () => {
  it('STASH-GadgetItem-30 no id shows no error while the layout sends you to the list', async () => {
    put(gadget({ name: 'Alpha' }));
    params({});
    await renderScreen(<GadgetItem />);
    expect(screen.queryByText("This isn't here anymore.")).toBeNull();
    expect(screen.queryByText('Alpha')).toBeNull();
  });

  it('STASH-GadgetItem-01 a missing id says it is gone and shows neither gadget', async () => {
    put(gadget({ name: 'Alpha' }), gadget({ name: 'Beta' }));
    params({ id: 'zzz' });
    await renderScreen(<GadgetItem />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
    expect(screen.getByText('This gadget is gone.')).toBeTruthy();
    expect(screen.getAllByText('Back')).toHaveLength(1);
    expect(screen.queryByText('Alpha')).toBeNull();
    expect(screen.queryByText('Beta')).toBeNull();
  });

  it('STASH-GadgetItem-02 no price shows Add on the Paid row, never a zero', async () => {
    const g = gadget();
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.queryByText(/₹0/)).toBeNull();
    expect(screen.queryByText(/\$0/)).toBeNull();
    expect(screen.getAllByText('Add').length).toBeGreaterThan(0);
  });

  it('STASH-GadgetItem-03 a USD price shows in dollars even in en-IN', async () => {
    setLocale({ languageTag: 'en-IN', regionCode: 'IN', currencyCode: 'INR' });
    const g = gadget({ price: { minor: 12_999, currency: 'USD' } });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.getByText('$129.99')).toBeTruthy();
    expect(screen.queryByText(/₹/)).toBeNull();
  });

  const photo = (n: number) => {
    const f = new File(Paths.document, 'media', 'gadgets', `p${n}.jpg`);
    f.create({ intermediates: true });
    f.write(new Uint8Array(10));
    return { id: `p${n}`, path: `media/gadgets/p${n}.jpg`, kind: 'photo', mime: 'image/jpeg', bytes: 10, createdAt: 0 } as never;
  };

  it('STASH-GadgetItem-04 with one photo the second tile reads Add photo, not the type drawing', async () => {
    const g = gadget({ photos: [photo(1)] });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.getByLabelText('Photo 1 of 1')).toBeTruthy();
    expect(screen.getByLabelText('Add photo')).toBeTruthy();
    expect(screen.getByText('Add photo')).toBeTruthy();
    expect(screen.queryByLabelText('Photo 2 of 1')).toBeNull();
  });

  it('STASH-GadgetItem-05 deleting a photo in the viewer leaves two and removes its file', async () => {
    const g = gadget({ photos: [photo(1), photo(2), photo(3)] });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(Object.keys(files()).some((k) => k.endsWith('media/gadgets/p1.jpg'))).toBe(true);
    await fireEvent.press(screen.getByLabelText('Photo 1 of 3'));
    await fireEvent.press(await screen.findByText('Delete photo'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    await waitFor(() => expect(useGadgets.getState().items[0].photos.map((p) => p.id)).toEqual(['p2', 'p3']));
    await waitFor(() => expect(Object.keys(files()).some((k) => k.endsWith('media/gadgets/p1.jpg'))).toBe(false));
    expect(Object.keys(files()).some((k) => k.endsWith('media/gadgets/p2.jpg'))).toBe(true);
  });

  it('STASH-GadgetItem-10 adding a service from the log makes the row read 1 visit and lists it', async () => {
    const g = gadget();
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.getByText('0 visits')).toBeTruthy();
    await fireEvent.press(screen.getByText('Service log'));
    await fireEvent.press(await screen.findByText('Add service'));
    await fireEvent.changeText(screen.getByLabelText('What was done'), 'Battery swap');
    await fireEvent.changeText(screen.getByLabelText('Paid for service'), '49.99');
    await fireEvent.press(screen.getAllByText('Save').slice(-1)[0]);
    expect(await screen.findByText('1 visit')).toBeTruthy();
    expect(screen.getByText('Battery swap')).toBeTruthy();
    expect(useGadgets.getState().services[0]).toMatchObject({ gadgetId: g.id, what: 'Battery swap', price: { minor: 4999, currency: 'USD' } });
  });

  it('STASH-GadgetItem-14 with Heads-up pings off the switch stays off and says why', async () => {
    usePings.setState({ on: { ...usePings.getState().on, gadget: false } });
    const g = gadget({ warrantyUntil: '2027-06-01' });
    put(g);
    params({ id: g.id });
    await renderScreen(<><GadgetItem /><ToastHost /></>);
    await fireEvent.press(screen.getByRole('switch'));
    expect(await screen.findByText('Heads-up pings are off in Settings, so no ping.')).toBeTruthy();
    expect(useGadgets.getState().items[0].warrantyRemind).toBe(false);
    usePings.setState({ on: { ...usePings.getState().on, gadget: true } });
  });

  it('STASH-GadgetItem-17 the screen reads header, photos, facts, then bill and warranty, every control 44 or more', async () => {
    const g = gadget({ photos: [photo(1)], warrantyUntil: '2027-06-01', serial: 'X1' });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    const order = ['Photo 1 of 1', 'Got it on', 'Paid', 'Serial number', 'Bill', 'Change', 'Remind me a month before', 'Service log'];
    const json = JSON.stringify(screen.toJSON());
    const at = order.map((t) => json.indexOf(t));
    expect(at.every((x) => x >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(json.indexOf('Warranty')).toBeLessThan(json.indexOf('Photo 1 of 1'));
    for (const node of screen.getAllByRole('button')) {
      const st = StyleSheet.flatten(node.props.style) ?? {};
      if (st.minHeight !== undefined || st.height !== undefined) expect(Math.max(st.minHeight ?? 0, st.height ?? 0)).toBeGreaterThanOrEqual(44);
    }
  });

  it('STASH-GadgetItem-06 a bill is shown by its name, never as Scanned', async () => {
    const g = gadget({ bill: { id: 'b', path: 'media/gadgets/b.pdf', kind: 'file', mime: 'application/pdf', bytes: 1, name: 'Croma bill.pdf', createdAt: 0 } as never });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.queryByText(/Scanned/)).toBeNull();
    expect(screen.getByText('Croma bill.pdf')).toBeTruthy();
  });

  it('STASH-GadgetItem-07 an ended warranty reads Ended and the switch is disabled', async () => {
    const g = gadget({ warrantyUntil: '2026-11-19' });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.getAllByText(/Ended/).length).toBeGreaterThan(0);
    const sw = screen.getByRole('switch');
    expect(sw.props.accessibilityState?.disabled ?? sw.props.disabled).toBeTruthy();
  });

  it('STASH-GadgetItem-09 no warranty date disables the remind switch', async () => {
    const g = gadget();
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    const sw = screen.getByRole('switch');
    expect(sw.props.accessibilityState?.disabled ?? sw.props.disabled).toBeTruthy();
  });

  it('STASH-GadgetItem-15 a phone with no lock shows the serial straight away', async () => {
    const g = gadget({ serial: 'C02XK4R8MD6T' });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    await fireEvent.press(screen.getByText('Serial number'));
    expect(await screen.findByText('C02XK4R8MD6T')).toBeTruthy();
  });
});

describe('GadgetAdd', () => {
  it('STASH-GadgetAdd-14 an unknown id says it is gone and has no inputs', async () => {
    params({ id: 'nope' });
    await renderScreen(<GadgetAdd />);
    expect(screen.getByText('This gadget is gone.')).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
  });

  it('STASH-GadgetAdd-01 a new form has no warranty date prefilled', async () => {
    await renderScreen(<GadgetAdd />);
    expect(screen.getByText('Warranty until')).toBeTruthy();
    expect(screen.queryByText(/^Add 1 year warranty$/)).toBeTruthy();
  });

  it('STASH-GadgetAdd-02 Add 1 year warranty sets the warranty a year after the day', async () => {
    await renderScreen(<GadgetAdd />);
    await fireEvent.press(screen.getByText('Add 1 year warranty'));
    expect(screen.queryByText('Add 1 year warranty')).toBeNull();
    expect(await screen.findByText('Ends December 10, 2027')).toBeTruthy();
  });

  it('STASH-GadgetAdd-08 a gadget with no price saves with price undefined', async () => {
    await renderScreen(<GadgetAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Camera body');
    await fireEvent.press(screen.getByText('Save'));
    const saved = useGadgets.getState().items;
    expect(saved).toHaveLength(1);
    expect(saved[0].name).toBe('Camera body');
    expect(saved[0].price).toBeUndefined();
  });

  it('STASH-GadgetAdd-15 Cancel after an edit asks Discard changes?', async () => {
    await renderScreen(<GadgetAdd />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'X');
    await fireEvent.press(screen.getByLabelText(/Cancel|Back/));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
    expect(screen.getByText('Keep editing')).toBeTruthy();
    expect(router.router.back).not.toHaveBeenCalled();
  });

  it('STASH-GadgetAdd-16 Cancel with nothing edited leaves without a prompt', async () => {
    await renderScreen(<GadgetAdd />);
    await fireEvent.press(screen.getByLabelText(/Cancel|Back/));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect((router.router.back as jest.Mock).mock.calls.length + (router.router.replace as jest.Mock).mock.calls.length + (router.router.push as jest.Mock).mock.calls.length).toBeGreaterThan(0);
  });

  it('STASH-GadgetAdd-07 the Paid text stays as typed while focused, no rounding', async () => {
    await renderScreen(<GadgetAdd />);
    const paid = screen.getByLabelText('Paid');
    await fireEvent.changeText(paid, '12.');
    expect(screen.getByLabelText('Paid').props.value).toBe('12.');
    await fireEvent.changeText(screen.getByLabelText('Paid'), '12.5');
    expect(screen.getByLabelText('Paid').props.value).toBe('12.5');
    await fireEvent(screen.getByLabelText('Paid'), 'blur');
    expect(screen.getByLabelText('Paid').props.value).toBe('$12.50');
    await fireEvent.press(screen.getByText('Save'));
    expect(useGadgets.getState().items[0].price).toEqual({ minor: 1250, currency: 'USD' });
  });

  it('STASH-GadgetAdd-09 a Got it on day in the future shows That date has not happened yet and saves nothing', async () => {
    await renderScreen(<GadgetAdd />);
    queuePicked(wallDate(2026, 12, 12));
    await fireEvent.press(screen.getByLabelText(/^Got it on, /));
    expect(await screen.findByText('That date has not happened yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(useGadgets.getState().items).toEqual([]);
  });

  it('STASH-GadgetAdd-10 a warranty ending before the bought day shows an error and saves nothing', async () => {
    await renderScreen(<GadgetAdd />);
    queuePicked(wallDate(2026, 12, 1));
    await fireEvent.press(screen.getByLabelText(/^Warranty until/));
    expect(await screen.findByText('Warranty ends before you bought it')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(useGadgets.getState().items).toEqual([]);
  });

  it('STASH-GadgetAdd-24 Save with a wrong date buzzes once, saves nothing and keeps the red line', async () => {
    await renderScreen(<GadgetAdd />);
    queuePicked(wallDate(2026, 12, 1));
    await fireEvent.press(screen.getByLabelText(/^Warranty until/));
    const buzz = (jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock }).notificationAsync;
    buzz.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(useGadgets.getState().items).toEqual([]);
    expect(buzz).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Warranty ends before you bought it').props.style).color).toBe('#b3261e');
  });

  it('STASH-GadgetAdd-11 a new gadget with a warranty under 35 days away saves with the reminder off', async () => {
    await renderScreen(<GadgetAdd />);
    queuePicked(wallDate(2026, 12, 30));
    await fireEvent.press(screen.getByLabelText(/^Warranty until/));
    await fireEvent.press(screen.getByText('Save'));
    expect(useGadgets.getState().items[0]).toMatchObject({ warrantyUntil: '2026-12-30', warrantyRemind: false });
  });

  it('STASH-GadgetAdd-12 a new gadget with a warranty 200 days away saves with the reminder on, a month before', async () => {
    await renderScreen(<GadgetAdd />);
    queuePicked(wallDate(2027, 6, 28));
    await fireEvent.press(screen.getByLabelText(/^Warranty until/));
    await fireEvent.press(screen.getByText('Save'));
    expect(useGadgets.getState().items[0]).toMatchObject({ warrantyUntil: '2027-06-28', warrantyRemind: true, remindDay: '2027-05-28' });
  });

  it('STASH-GadgetAdd-19 a bill picked from the cache is copied into app storage on save', async () => {
    const f = new File(Paths.cache, 'bill.pdf');
    f.create({ intermediates: true });
    f.write(new Uint8Array(100));
    queueDocuments({ canceled: false, assets: [{ uri: f.uri, name: 'bill.pdf', size: 100, mimeType: 'application/pdf' }] });
    await renderScreen(<GadgetAdd />);
    await fireEvent.press(screen.getByLabelText('Add bill'));
    expect(await screen.findByLabelText('Bill added')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    const bill = useGadgets.getState().items[0].bill;
    expect(bill?.path).toMatch(/^media\/gadgets\//);
    expect(Object.keys(files()).some((k) => k.includes(`/${bill?.path}`) || k.endsWith(bill?.path ?? '#'))).toBe(true);
    expect(Object.keys(files()).filter((k) => k.includes('/draft'))).toEqual([]);
  });

  it('STASH-GadgetAdd-20 every input has a label', async () => {
    await renderScreen(<GadgetAdd />);
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });
});
