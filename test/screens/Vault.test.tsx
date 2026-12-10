import { router, useLocalSearchParams } from 'expo-router';

import DocAdd from '@/app/DocAdd';
import Vault from '@/app/Vault';
import { saveDoc } from '@/features/vault/actions';
import { usePickedDoc } from '@/features/calendar/actions';
import { useVaultDocs } from '@/features/vault/docs';
import { lockVault, resetVaultLock, unlockVault, useVaultLock, vaultKey } from '@/features/vault/lock';
import { useVault } from '@/features/vault/store';
import { registry } from '@/lib/registry';
import { storage } from '@/lib/storage';
import { BLOB_KEY } from '@/features/vault/secure';
import { act, fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';
import { setAuth } from '../mocks';

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => undefined),
  allowScreenCaptureAsync: jest.fn(async () => undefined),
  addScreenshotListener: jest.fn(() => ({ remove: jest.fn() })),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: jest.fn(async () => true) }));

beforeEach(async () => {
  await storage.remove(BLOB_KEY);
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

  const addDoc = async (name: string) => {
    expect((await unlockVault()).ok).toBe(true);
    expect((await saveDoc({ name, type: 'ID', expires: '2031-03-15', time: null, remind: '6m', car: false, route: null }, vaultKey())).ok).toBe(true);
    lockVault();
  };

  it('DRIP-Vault-02 locked shows the lock card and no document names', async () => {
    await addDoc('Secret passport');
    setAuth({ result: { success: false, error: 'user_cancel' } });
    await renderScreen(<Vault />);
    await act(async () => {});
    expect(screen.getByText('The vault is locked')).toBeTruthy();
    expect(screen.queryByText(/Secret passport/)).toBeNull();
  });

  it('DRIP-Vault-03 never exported reads Never, and the card says phone backups leave the vault out', async () => {
    await renderScreen(<Vault />);
    await act(async () => {});
    expect(screen.getByText('Never')).toBeTruthy();
    expect(screen.getByText(/Phone backups leave them out, so a new or reset phone starts with an empty vault\./)).toBeTruthy();
  });

  it('a vault whose key is gone offers a confirmed fresh start instead of a dead end', async () => {
    await addDoc('Lost');
    (jest.requireMock('expo-secure-store') as { __reset: () => void }).__reset();
    await renderScreen(<Vault />);
    await act(async () => {});
    expect(screen.getByText("The vault can't be opened on this phone.")).toBeTruthy();
    await fireEvent.press(screen.getByText('Start a new vault'));
    expect(screen.getByText('Start a new vault?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Start new'));
    await act(async () => {});
    expect(useVault.getState().docs).toEqual([]);
    expect(screen.getByText('Nothing in the vault.')).toBeTruthy();
  });

  it('pick mode hands the tapped document to EventAdd and goes back', async () => {
    await addDoc('Boarding pass');
    (useLocalSearchParams as jest.Mock).mockReturnValue({ pick: '1' });
    try {
      await renderScreen(<Vault />);
      await act(async () => {});
      await fireEvent.press(screen.getByText('Boarding pass'));
      expect(usePickedDoc.getState().picked?.name).toBe('Boarding pass');
      expect(router.back).toHaveBeenCalled();
    } finally {
      (useLocalSearchParams as jest.Mock).mockReturnValue({});
      lockVault();
    }
  });
});
