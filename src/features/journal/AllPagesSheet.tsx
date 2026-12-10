import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { formatDay } from '@/lib/format';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Note, Sheet, T } from '@/ui';
import { useJournal } from './store';

const PAGE = 50;

/** Every page, newest first, 50 at a time. Tap opens that day. */
export function AllPagesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const entries = useJournal((s) => s.entries);
  const [shown, setShown] = useState(PAGE);
  const rows = live(entries).sort((a, b) => (a.day < b.day ? 1 : -1));
  return (
    <Sheet open={open} onClose={onClose} title="All pages">
      {rows.length ? (
        <FlatList style={{ maxHeight: 360 }} data={rows.slice(0, shown)} keyExtractor={(e) => e.id}
          renderItem={({ item }) => (
            <Pressable onPress={() => { onClose(); go('Journal', { day: item.day }); }} accessibilityRole="button" accessibilityLabel={`${formatDay(item.day, 'long')}${item.mood ? `, ${item.mood}` : ''}`}
              style={{ minHeight: 52, paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.line }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T w={600}>{formatDay(item.day, 'long')}</T>
                {item.mood ? <T color="sub">{item.mood}</T> : null}
              </View>
              {item.text.trim() ? <T size={14} lh={19} color="sub">{item.text.length > 80 ? `${item.text.slice(0, 80)}…` : item.text}</T> : null}
            </Pressable>
          )} />
      ) : <Note>Your pages show up here.</Note>}
      {rows.length > shown ? <Btn label="Show more" kind="s" onPress={() => setShown((n) => n + PAGE)} /> : null}
      <Btn label="Done" kind="s" onPress={onClose} />
    </Sheet>
  );
}
