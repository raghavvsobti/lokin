import { BUNDLES, offFor } from '../bundles';
import { canHide, featureOf } from '../catalog';

describe('onboarding bundles', () => {
  it('FIND-Onboard-01 every bundle id is a catalog place a person can switch off, used once', () => {
    const ids = BUNDLES.flatMap((b) => b.ids);
    for (const id of ids) {
      expect(featureOf(id)).toBeDefined();
      expect(canHide(id)).toBe(true);
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(BUNDLES.map((b) => b.key)).size).toBe(BUNDLES.length);
  });

  it('FIND-Onboard-02 offFor returns the ids of unselected bundles only', () => {
    expect(offFor(BUNDLES.map((b) => b.key))).toEqual([]);
    expect(offFor(['gym'])).not.toContain('GymPlan');
    expect(offFor(['gym'])).toContain('Fast');
    expect(offFor(BUNDLES.filter((b) => b.key !== 'wardrobe').map((b) => b.key))).toEqual(['Wardrobe', 'Outfit']);
    expect(offFor([])).toHaveLength(BUNDLES.flatMap((b) => b.ids).length);
  });
});
