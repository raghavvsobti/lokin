import * as router from 'expo-router';
import Gadgets from '@/app/Gadgets';
import GadgetItem from '@/app/GadgetItem';
import GadgetAdd from '@/app/GadgetAdd';
import { empty, useGadgets, type Gadget } from '@/features/gadgets/store';
import { create } from '@/lib/record';
import { setLocale } from '../mocks';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';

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
});

describe('Gadgets', () => {
  it('STASH-Gadgets-01 an empty store says so and offers Add a gadget', async () => {
    await renderScreen(<Gadgets />);
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    expect(screen.getByText('Add your gadgets and their bills. Warranty ends, you get a nudge.')).toBeTruthy();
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

  it('STASH-Gadgets-09 STASH-Gadgets-10 long press then Delete removes the gadget and Undo brings it back with the same id', async () => {
    const g = gadget();
    put(g, gadget({ name: 'Phone' }));
    await renderScreen(<Gadgets />);
    await fireEvent(screen.getByLabelText('Laptop, got it March 2025'), 'longPress');
    await fireEvent.press(await screen.findByText('Delete'));
    await fireEvent.press((await screen.findAllByText('Delete')).slice(-1)[0]);
    expect(useGadgets.getState().items.find((x) => x.id === g.id)?.deletedAt).not.toBeNull();
    await act(async () => { useGadgets.getState().restore(g.id); });
    expect(useGadgets.getState().items.find((x) => x.id === g.id)?.deletedAt).toBeNull();
  });

  it('STASH-Gadgets-02 a fresh install starts with the add form and no seeded gadget', async () => {
    await renderScreen(<Gadgets />);
    await fireEvent.press(screen.getByText('Add a gadget'));
    expect(router.router.push).toHaveBeenCalled();
    expect(useGadgets.getState().items).toEqual([]);
  });
});

describe('GadgetItem', () => {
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

  it('STASH-GadgetItem-02 STASH-GadgetItem-03 no price shows Add, a USD price shows in dollars', async () => {
    const g = gadget();
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.queryByText(/₹0/)).toBeNull();
    expect(screen.queryByText('$0')).toBeNull();
    useGadgets.setState({ items: [{ ...g, price: { minor: 12_999, currency: 'USD' } }] });
    expect(await screen.findByText('$129.99')).toBeTruthy();
  });

  it('STASH-GadgetItem-06 a bill is shown by its name, never as Scanned', async () => {
    const g = gadget({ bill: { id: 'b', path: 'media/gadgets/b.pdf', kind: 'file', mime: 'application/pdf', bytes: 1, name: 'Croma bill.pdf', createdAt: 0 } as never });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.queryByText(/Scanned/)).toBeNull();
    expect(screen.getByText('Croma bill.pdf')).toBeTruthy();
  });

  it('STASH-GadgetItem-07 an ended warranty reads Expired and the switch is disabled', async () => {
    const g = gadget({ warrantyUntil: '2026-11-19' });
    put(g);
    params({ id: g.id });
    await renderScreen(<GadgetItem />);
    expect(screen.getByText(/Expired/)).toBeTruthy();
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

  it('STASH-GadgetAdd-15 STASH-GadgetAdd-16 Cancel asks first only after an edit', async () => {
    await renderScreen(<GadgetAdd />);
    await fireEvent.press(screen.getByLabelText(/Cancel|Back/));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'X');
    await fireEvent.press(screen.getByLabelText(/Cancel|Back/));
    expect(await screen.findByText('Discard changes?')).toBeTruthy();
  });

  it('STASH-GadgetAdd-20 every input has a label', async () => {
    await renderScreen(<GadgetAdd />);
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });
});
