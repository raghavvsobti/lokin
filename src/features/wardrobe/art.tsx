import { Image } from 'expo-image';
import { View } from 'react-native';

import { uriOf, type MediaRef } from '@/lib/media';
import { useTheme } from '@/theme';
import { Art } from '@/ui';
import type { ClothCat } from './store';

/** Canvas drawings. Each is a placeholder shown until the piece has a photo. */
const XML: Record<ClothCat, { xml: string; main: string }> = {
  Jacket: {
    main: '#34435a',
    xml: '<path d="M47 22l13 9 13-9 20 11 7 60H84l-3-34v47H39V59l-3 34H20l7-60z" fill="#34435a"/><path d="M47 22l13 16 13-16-13 9z" fill="#222e40"/><path d="M60 38v68" stroke="#c9ced6" stroke-width="1.500"/><path d="M45 80h9M66 80h9" stroke="#222e40" stroke-width="2"/>',
  },
  Shoes: {
    main: '#fafafa',
    xml: '<path d="M14 64c10 5 18 1 23-9l8-5 25 21c9 6 34 4 37 17v5H14z" fill="#fafafa" stroke="#c4c4c9" stroke-width="1.500"/><path d="M12 91h96v5a4 4 0 01-4 4H16a4 4 0 01-4-4z" fill="#d8d3c8"/><path d="M47 62l7-5M54 68l7-5M61 74l7-5" stroke="#8a8a90" stroke-width="2"/><path d="M14 66v22h17c2-9 0-16-6-21z" fill="#b9773f"/>',
  },
  Jeans: {
    main: '#51688a',
    xml: '<path d="M38 18h44l8 90H67l-7-58-7 58H30z" fill="#51688a"/><path d="M38 18h44l1 9H37z" fill="#415573"/><path d="M60 27v23M39 33q9 2 10-6M81 33q-9 2-10-6" stroke="#c08a4e" stroke-width="1.500" fill="none"/>',
  },
  Shirt: {
    main: '#f4efe6',
    xml: '<path d="M46 22l14 8 14-8 26 15-9 21-11-5v53H40V53l-11 5-9-21z" fill="#f4efe6" stroke="#cfc8ba" stroke-width="1.500"/><path d="M46 22l14 16 14-16M60 38v68" stroke="#cfc8ba" stroke-width="1.500" fill="none"/><g fill="#a59c8a"><circle cx="63" cy="50" r="1.500"/><circle cx="63" cy="66" r="1.500"/><circle cx="63" cy="82" r="1.500"/></g>',
  },
  Other: {
    main: '#f4efe6',
    xml: '<path d="M46 22l14 8 14-8 26 15-9 21-11-5v53H40V53l-11 5-9-21z" fill="#f4efe6" stroke="#cfc8ba" stroke-width="1.500"/><path d="M46 22l14 16 14-16M60 38v68" stroke="#cfc8ba" stroke-width="1.500" fill="none"/>',
  },
};

/** The drawing for a type, filled with the piece's own color so pieces can be told apart. */
export function clothXml(cat: ClothCat, color?: string) {
  const a = XML[cat];
  return color ? a.xml.split(`fill="${a.main}"`).join(`fill="${color}"`) : a.xml;
}

export function ClothArt({ cat, color, size }: { cat: ClothCat; color?: string; size: number }) {
  return <Art xml={clothXml(cat, color)} size={size} />;
}

/**
 * A piece as a picture: its photo when there is one, else the drawing.
 * `box` is the tile size, `art` the drawing size inside it.
 */
export function ClothPic({ cat, color, photo, box, art, radius = 16, bg }: { cat: ClothCat; color?: string; photo?: MediaRef | null; box: number | '100%'; art: number; radius?: number; bg?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: box, height: box === '100%' ? undefined : box, aspectRatio: box === '100%' ? 1 : undefined, borderRadius: radius, overflow: 'hidden', backgroundColor: bg ?? c.fill, alignItems: 'center', justifyContent: 'center' }}>
      {photo ? <Image source={{ uri: uriOf(photo) }} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : <ClothArt cat={cat} color={color} size={art} />}
    </View>
  );
}
