/** Size tables and shoe size conversion. A stored size is a plain string such as `M`, `32` or `UK 9`. */
export type ShoeSystem = 'EU' | 'UK' | 'US';

export const CLOTH_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'] as const;
export const WAISTS = Array.from({ length: 23 }, (_, i) => String(24 + i));

const halves = (from: number, to: number): string[] => {
  const out: string[] = [];
  for (let n = from; n <= to; n += 0.5) out.push(String(n));
  return out;
};

export const SHOE_RANGE: Record<ShoeSystem, string[]> = { EU: halves(35, 50), UK: halves(2, 14), US: halves(4, 15) };
export const SHOE_SYSTEMS: readonly ShoeSystem[] = ['EU', 'UK', 'US'];

/** Men's UK size as the middle: EU is UK plus 34, US is UK plus 1. */
const OFFSET: Record<ShoeSystem, number> = { EU: 34, UK: 0, US: 1 };

/** `shoeConvert(9, 'UK', 'EU')` is 43. Rounds to the nearest half. */
export function shoeConvert(value: number, from: ShoeSystem, to: ShoeSystem): number {
  return Math.round((value - OFFSET[from] + OFFSET[to]) * 2) / 2;
}

/** Split `UK 9` into its parts. Null for anything else. */
export function parseShoe(size: string): { system: ShoeSystem; value: string } | null {
  const m = /^(EU|UK|US) (\d+(?:\.5)?)$/.exec(size);
  return m ? { system: m[1] as ShoeSystem, value: m[2] } : null;
}

export const shoeSize = (system: ShoeSystem, value: string): string => `${system} ${value}`;

/** The size choices for a type. Null means free text. */
export function sizeChoices(cat: string): readonly string[] | null {
  if (cat === 'Jeans') return WAISTS;
  if (cat === 'Shirt' || cat === 'Jacket') return CLOTH_SIZES;
  return null;
}
