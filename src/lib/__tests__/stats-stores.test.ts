import '@/features';
import { registry } from '../registry';
import { listStats, statNeeds } from '../stats';

describe('stats and their stores', () => {
  it('FOUND-Stats-10 after @/features loads, every store a stat needs is registered', () => {
    const missing = listStats().flatMap((id) => statNeeds(id).filter((n) => !registry.has(n)).map((n) => `${id} needs ${n}`));
    expect(missing).toEqual([]);
  });
});
