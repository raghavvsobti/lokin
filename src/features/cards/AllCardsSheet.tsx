import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';

import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Btn, Field, Note, Sheet, T, toast } from '@/ui';
import { useCards } from './store';

/** "All cards": every card by deck, newest first, with search. Edit opens CardAdd, Delete has Undo. */
export function AllCardsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const cards = useCards((s) => s.cards);
  const decks = useCards((s) => s.decks);
  const { removeCard, restoreCard } = useCards.getState();
  const [q, setQ] = useState('');
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const name = new Map(decks.map((d) => [d.id, d.name]));
    return live(cards)
      .filter((x) => !term || x.front.toLowerCase().includes(term) || x.back.toLowerCase().includes(term))
      .sort((a, b) => (name.get(a.deckId) ?? '').localeCompare(name.get(b.deckId) ?? '') || b.createdAt - a.createdAt)
      .map((x) => ({ card: x, deck: name.get(x.deckId) ?? 'Cards' }));
  }, [cards, decks, q]);

  return (
    <Sheet open={open} onClose={onClose} title="All cards">
      <View style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 16, backgroundColor: c.fill, justifyContent: 'center' }}>
        <Field value={q} onChangeText={setQ} placeholder="Search cards" accessibilityLabel="Search cards" autoCapitalize="none" />
      </View>
      {rows.length ? (
        <FlatList style={{ maxHeight: 340 }} data={rows} keyExtractor={(r) => r.card.id} initialNumToRender={12}
          renderItem={({ item }) => (
            <View style={{ paddingVertical: 8, gap: 6, borderTopWidth: 1, borderTopColor: c.line }}>
              <T size={14} lh={19} color="sub">{item.deck}</T>
              <T w={600}>{item.card.front}</T>
              <T color="sub">{item.card.back}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn label="Edit" kind="s" style={{ flex: 1 }} onPress={() => { onClose(); go('CardAdd', { id: item.card.id }); }} />
                <Btn label="Delete" kind="s" style={{ flex: 1 }} onPress={() => {
                  removeCard(item.card.id);
                  toast('Card deleted.', { action: { label: 'Undo', onPress: () => restoreCard(item.card.id) } });
                }} />
              </View>
            </View>
          )} />
      ) : <Note>No cards match.</Note>}
      <Btn label="Done" kind="s" onPress={onClose} />
    </Sheet>
  );
}
