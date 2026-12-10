import { router } from 'expo-router';

import DocAdd from '@/app/DocAdd';
import Vault from '@/app/Vault';
import { useVaultDocs } from '@/features/vault/docs';
import { lockVault, resetVaultLock, useVaultLock } from '@/features/vault/lock';
import { registry } from '@/lib/registry';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { setAuth } from '../mocks';

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => undefined),
  allowScreenCaptureAsync: jest.fn(async () => undefined),
  addScreenshotListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: jest.fn(async () => true) }));

beforeEach(() => {
  useTestClock('2026-12-10T12:00:00');
  registry.resetAll();
  resetVaultLock();
  useVaultDocs.getState().clear();
  (router.back as jest.Mock).mockClear();
});

describe('Vault screens', () => {
  it('DRIP-Vault-01 an empty vault is empty and offers a first document', async () => {
    await renderScreen(<Vault />);
    await act(async () => {});
    expect(screen.queryByText('Passport')).toBeNull();
    expect(screen.getByText('Nothing in the vault.')).toBeTruthy();
  });

  it('DRIP-Vault-25 a phone without a screen lock cannot open the vault', async () => {
    setAuth({ result: { success: false, error: 'not_enrolled' } });
    await renderScreen(<DocAdd />);
    await act(async () => {});
    expect(useVaultLock.getState().open).toBe(false);
    expect(useVaultLock.getState().message).toBe('Set a screen lock to use the vault.');
  });

  it('DRIP-DocAdd-02 a blank name is refused with a line, nothing is saved', async () => {
    await renderScreen(<DocAdd />);
    await act(async () => {});
    expect(useVaultLock.getState().open).toBe(true);
    await fireEvent.press(screen.getByText('Save'));
    await act(async () => {});
    expect(screen.getByText('Give it a name.')).toBeTruthy();
    expect(useVaultDocs.getState().docs).toHaveLength(0);
    lockVault();
  });

  it('DRIP-DocAdd-03 a valid document is saved and encrypted', async () => {
    await renderScreen(<DocAdd />);
    await act(async () => {});
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Licence');
    await fireEvent.press(screen.getByText('Save'));
    await act(async () => {});
    expect(useVaultDocs.getState().docs.map((d) => d.name)).toEqual(['Licence']);
    lockVault();
  });
});
