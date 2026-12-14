import '@/features';

import Medicine from '@/app/Medicine';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
});

describe('Med kit today tray', () => {
  it('GLOW-Medicine-30 tapping a pill that is due logs a dose with an Undo toast; a taken pill stays put', async () => {
    const m = useMedicine.getState().save({ ...blankMed(), name: 'Vitamin D', remindTimes: [540] });
    await renderScreen(<><Medicine /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Take Vitamin D'));
    expect(useMedicine.getState().doses.filter((d) => d.medId === m.id && d.deletedAt === null)).toHaveLength(1);
    expect(await screen.findByText('Logged Vitamin D')).toBeTruthy();
    expect(screen.getByLabelText('Vitamin D, taken today')).toBeTruthy();
    expect(screen.queryByLabelText('Take Vitamin D')).toBeNull();
  });
});
