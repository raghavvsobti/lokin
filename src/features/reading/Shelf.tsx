import { ScrollView, View } from 'react-native';

import { Rise } from '@/features/fx/motion';
import type { Book } from '@/features/reading/store';
import { spineOf } from '@/features/reading/spine';
import { ON_HERO, useTheme } from '@/theme';

/** The shelf: one spine per book, fatter for longer books. Finished books stand tall, the one you are reading leans out, next ones lean in. Decorative: the lists below carry the names. */
export function Shelf({ books }: { books: Book[] }) {
  const { c, dark } = useTheme();
  if (!books.length) return null;
  const order = [...books.filter((b) => b.status === 'done'), ...books.filter((b) => b.status === 'now'), ...books.filter((b) => b.status === 'next')];
  return (
    <View testID="shelf" accessible={false} importantForAccessibility="no-hide-descendants">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'flex-end', gap: 4, paddingHorizontal: 12, paddingTop: 14 }}>
        {order.map((b, i) => {
          const s = spineOf(b.title, b.pages);
          const now = b.status === 'now';
          const lean = b.status === 'next' ? '4deg' : now ? '-6deg' : '0deg';
          return (
            <Rise key={b.id} index={i} step={40}>
              <View style={{ width: s.w, height: s.h + (now ? 14 : 0), backgroundColor: s.bg, borderRadius: 4, borderWidth: 2, borderColor: dark ? c.line : ON_HERO, opacity: b.status === 'next' ? 0.7 : 1, justifyContent: 'space-between', paddingVertical: 12, alignItems: 'center', transform: [{ rotate: lean }] }}>
                <View style={{ width: '70%', height: 3, borderRadius: 2, backgroundColor: ON_HERO, opacity: 0.55 }} />
                <View style={{ width: '70%', height: 3, borderRadius: 2, backgroundColor: ON_HERO, opacity: 0.55 }} />
              </View>
            </Rise>
          );
        })}
      </ScrollView>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: dark ? c.line : ON_HERO, marginTop: 0 }} />
    </View>
  );
}
