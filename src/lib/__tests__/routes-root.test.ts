import { rootMove } from '@/lib/routes';

describe('NAV-Tabs-01 a tab root is never opened twice', () => {
  it('opens a tab on top of Today', () => {
    expect(rootMove(['index'], '/squad')).toBe('push');
  });
  it('swaps one tab root for another, so they never pile up', () => {
    expect(rootMove(['index', 'squad'], '/glow')).toBe('replace');
    expect(rootMove(['index', 'more'], '/stash')).toBe('replace');
  });
  it('returns to a root that is already open and closes what is above it', () => {
    expect(rootMove(['index', 'squad', 'Person'], '/squad')).toBe('pop');
    expect(rootMove(['index', 'squad', 'Person', 'glow'], '/squad')).toBe('pop');
  });
  it('always returns to Today, which sits under everything', () => {
    expect(rootMove(['index', 'squad'], '/')).toBe('pop');
    expect(rootMove(['Person'], '/')).toBe('pop');
  });
  it('opens a tab on top of an inner screen, so Back still returns to it', () => {
    expect(rootMove(['index', 'squad', 'Person'], '/glow')).toBe('push');
  });
  it('opens on top when the open screens are not known yet', () => {
    expect(rootMove(null, '/squad')).toBe('push');
  });
});
