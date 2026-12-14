jest.mock('@/features/auth/perms', () => ({ readBattery: jest.fn(() => 'denied'), request: jest.fn(async () => 'granted') }));

import { fireEvent } from '@testing-library/react-native';

import { setStatus } from '@/lib/notify/permissions';
import { registry } from '@/lib/registry';
import { setSettings } from '@/lib/settings';
import { renderScreen, screen } from '../../../../test/render';
import { PingHealth } from '../PingHealth';

const perms = jest.requireMock('@/features/auth/perms') as { readBattery: jest.Mock; request: jest.Mock };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  setStatus({ permission: 'granted', exact: 'granted' });
  perms.readBattery.mockReturnValue('granted');
});

describe('PingHealth', () => {
  it('PING-Health-01 all well: nothing shows', async () => {
    await renderScreen(<PingHealth />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('PING-Health-02 sample data says alarms and pings are paused', async () => {
    setSettings({ demo: true });
    await renderScreen(<PingHealth />);
    expect(screen.getByText('Sample data is on. Alarms and pings are paused.')).toBeTruthy();
  });

  it('PING-Health-03 battery saver: Allow it asks the phone', async () => {
    perms.readBattery.mockReturnValue('denied');
    await renderScreen(<PingHealth />);
    expect(screen.getByText('Battery saver holds pings back.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Allow it' }));
    expect(perms.request).toHaveBeenCalledWith('battery');
  });

  it('PING-Health-04 Today shows only the worst problem', async () => {
    perms.readBattery.mockReturnValue('denied');
    setStatus({ permission: 'denied', exact: 'denied' });
    await renderScreen(<PingHealth only />);
    expect(screen.getByText('Alerts are off.')).toBeTruthy();
    expect(screen.queryByText('Battery saver holds pings back.')).toBeNull();
  });
});
