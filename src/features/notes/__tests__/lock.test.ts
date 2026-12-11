import { appStateChanged, RELOCK_MS, unlocked } from '../lock';

beforeEach(() => {
  unlocked.clear();
  appStateChanged('active', 0);
});

describe('locked notes relock', () => {
  it('SEC-NoteLock-01 a note locks again after the app was away longer than the grace', () => {
    unlocked.add('n1');
    appStateChanged('background', 1_000);
    expect(appStateChanged('active', 1_000 + RELOCK_MS + 1)).toBe(true);
    expect(unlocked.size).toBe(0);
  });

  it('SEC-NoteLock-02 a short trip away keeps it open', () => {
    unlocked.add('n1');
    appStateChanged('background', 1_000);
    expect(appStateChanged('active', 2_000)).toBe(false);
    expect(unlocked.has('n1')).toBe(true);
  });

  it('SEC-NoteLock-03 a clock set back while away locks the note instead of keeping it open', () => {
    unlocked.add('n1');
    appStateChanged('background', 10_000_000);
    expect(appStateChanged('active', 5_000_000)).toBe(true);
    expect(unlocked.size).toBe(0);
  });
});
