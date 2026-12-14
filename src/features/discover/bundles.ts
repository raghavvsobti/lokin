/** What a person can say they will use on the first run. Each bundle is a few places that go together. */
export type Bundle = { key: string; label: string; ids: string[] };

export const BUNDLES: readonly Bundle[] = [
  { key: 'gym', label: 'Gym', ids: ['GymPlan'] },
  { key: 'fasting', label: 'Fasting', ids: ['Fast'] },
  { key: 'medicine', label: 'Medicine', ids: ['Medicine'] },
  { key: 'drinks', label: 'Drinks tracking', ids: ['Sips'] },
  { key: 'kids', label: 'Kids', ids: ['Kids'] },
  { key: 'car', label: 'Car', ids: ['CarCheck'] },
  { key: 'wardrobe', label: 'Wardrobe', ids: ['Wardrobe', 'Outfit'] },
  { key: 'reading', label: 'Reading and words', ids: ['Reading', 'Words', 'Dictionary'] },
  { key: 'meditation', label: 'Meditation', ids: ['Meditate', 'Manifest', 'VisionBoard'] },
  { key: 'screen', label: 'Screen time', ids: ['ScreenTime'] },
  { key: 'travel', label: 'Travel and packing', ids: ['Packing', 'Map'] },
  { key: 'gadgets', label: 'Gadgets and warranties', ids: ['Gadgets'] },
  { key: 'home', label: 'Home jobs', ids: ['Home'] },
  { key: 'haircuts', label: 'Haircuts', ids: ['Salon'] },
];

/** The ids to switch off: every place in a bundle that was not selected. */
export function offFor(selected: readonly string[]): string[] {
  return BUNDLES.filter((b) => !selected.includes(b.key)).flatMap((b) => b.ids);
}
