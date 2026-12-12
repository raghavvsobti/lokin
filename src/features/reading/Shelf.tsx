import { useState } from 'react';
import { View } from 'react-native';

import { Rise } from '@/features/fx/motion';
import type { Book } from '@/features/reading/store';
import { SHELF_GAP as GAP, SHELF_PAD as PAD, shelfScale, spineOf } from '@/features/reading/spine';
import { ON_HERO, useTheme } from '@/theme';

/** The shelf: one spine per book, fatter for longer books. Finished books stand tall, the one you are reading leans out, next ones lean in. Decorative: the lists below carry the names. Every spine is on screen: they squeeze to fit, then wrap. */
export function Shelf({ books }: { books: Book[] }) {
  const { c, dark } = useTheme();
  const [avail, setAvail] = useState(0);
  if (!books.length) return null;
  const order = [...books.filter((b) => b.status === 'done'), ...books.filter((b) => b.status === 'now'), ...books.filter((b) => b.status === 'next')];
  const spines = order.map((b) => spineOf(b.title, b.pages));
  const k = shelfScale(spines.map((s) => s.w), avail);
  return (
    <View testID="shelf" accessible={false} importantForAccessibility="no-hide-descendants" onLayout={(e) => setAvail(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', flexWrap: k > 0.4 ? 'nowrap' : 'wrap', alignItems: 'flex-end', justifyContent: 'center', columnGap: GAP, rowGap: 10, paddingHorizontal: PAD, paddingTop: 14 }}>
        {order.map((b, i) => {
          const s = spines[i]!;
          const now = b.status === 'now';
          const lean = b.status === 'next' ? '4deg' : now ? '-6deg' : '0deg';
          return (
            <Rise key={b.id} index={i} step={40} style={{ flexShrink: 1 }}>
              <View style={{ width: Math.floor(s.w * k), height: s.h + (now ? 14 : 0), backgroundColor: s.bg, borderRadius: 4, borderWidth: 2, borderColor: dark ? c.line : ON_HERO, opacity: b.status === 'next' ? 0.7 : 1, justifyContent: 'space-between', paddingVertical: 12, alignItems: 'center', transform: [{ rotate: lean }] }}>
                <View style={{ width: '70%', height: 3, borderRadius: 2, backgroundColor: ON_HERO, opacity: 0.55 }} />
                <View style={{ width: '70%', height: 3, borderRadius: 2, backgroundColor: ON_HERO, opacity: 0.55 }} />
              </View>
            </Rise>
          );
        })}
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: dark ? c.line : ON_HERO, marginTop: 0 }} />
    </View>
  );
}
