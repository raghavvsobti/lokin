import '@/features';
import Sips from '@/app/Sips';
import { useSupplies } from '@/features/supplies/store';
import { registry } from '@/lib/registry';
import { renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T10:00:00', 'UTC');
});

describe('Sips', () => {
  it('GLOW-Sips-20 with no coffee or tea supply the beans row is hidden', async () => {
    await renderScreen(<Sips />);
    expect(screen.queryByText('Beans and tea leaves')).toBeNull();
  });

  it('GLOW-Sips-21 a low tea supply shows "1 low" on the beans row', async () => {
    const sup = useSupplies.getState();
    const id = sup.add({ name: 'Coffee beans', kind: 'Groceries', lastsDays: 10, lastsManual: true });
    useSupplies.getState().addPurchase(id, { date: '2026-12-01' });
    const atta = useSupplies.getState().add({ name: 'Atta', kind: 'Groceries', lastsDays: 10, lastsManual: true });
    useSupplies.getState().addPurchase(atta, { date: '2026-12-01' });
    await renderScreen(<Sips />);
    expect(screen.getByText('Beans and tea leaves')).toBeTruthy();
    expect(screen.getByText('1 low')).toBeTruthy();
  });

  it.each(['GLOW-Sips-04', 'GLOW-Sips-12', 'GLOW-Sips-18'])('%s no cups: default quick buttons, no chart data, usuals empty line', async () => {
    await renderScreen(<Sips />);
    for (const t of ['Log a cup and the week fills in here.', 'No cups yet today.', 'Log a cup and save it as a usual.']) expect(screen.getByText(t)).toBeTruthy();
    for (const q of ['Coffee', 'Tea', 'Green tea']) expect(screen.getByLabelText(`Log ${q}`)).toBeTruthy();
  });
});
