import { registry } from '@/lib/registry';
import { empty, useToday } from '../store';

beforeEach(() => { registry.resetAll(); useToday.setState(empty()); });

describe('markBurst', () => {
  it('remembers the day the confetti went off', () => {
    expect(useToday.getState().burstDay).toBeUndefined();
    useToday.getState().markBurst('2026-12-10');
    expect(useToday.getState().burstDay).toBe('2026-12-10');
  });
});
