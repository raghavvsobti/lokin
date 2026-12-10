const mockListeners: ((key: string, err: unknown) => void)[] = [];
jest.mock('@/lib/storage', () => ({ onStorageError: (fn: (key: string, err: unknown) => void) => (mockListeners.push(fn), () => undefined) }));
const mockToast = jest.fn();
jest.mock('@/ui/feedback', () => ({ toast: (...a: unknown[]) => mockToast(...a) }));

import { watchSaveErrors } from '../saveWarning';

describe('save failures', () => {
  beforeEach(() => mockToast.mockClear());

  it('PLATFORM-Store-18b a failed write tells the person, once per burst', () => {
    watchSaveErrors();
    mockListeners.forEach((fn) => fn('lokin.habits', new Error('ENOSPC')));
    mockListeners.forEach((fn) => fn('lokin.water', new Error('ENOSPC')));
    expect(mockToast).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls[0][0]).toBe("Couldn't save. Your phone may be full.");
  });
});
