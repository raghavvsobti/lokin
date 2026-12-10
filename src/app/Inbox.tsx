import { Pressable, View } from 'react-native';

import { useInbox, type InboxItem, type PingKind } from '@/lib/inbox';
import { usePings } from '@/lib/notify';
import { go } from '@/lib/routes';
import { BADGE, useTheme } from '@/theme';
import { Card, Group, Header, Icon, Screen, Section, T, TextBtn, type IconName } from '@/ui';

/** Artboard: design/screens/Inbox.dc.html */

const KIND: Record<PingKind, { bg: string; d: string }> = {
  manifest: { bg: '#ff6a13', d: '<path d="M12 3c1 4 5 5.500 5 10a5 5 0 01-10 0c0-2.500 1.500-3.500 2-5.500 1.500 1 2 2.500 2 2.500S12 7 12 3z"/>' },
  wish: { bg: '#ff4f8b', d: '<path d="M4 20h16v-7H4zM4 16c2 1 3-1 4 0s2 1 4 0 3-1 4 0 2 1 4 0M12 13V9M12 6.500c-1-1 0-2.500 0-3 0 .5 1 2 0 3z"/>' },
  refill: { bg: '#8b74ff', d: '<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>' },
  water: { bg: '#2f9bff', d: '<path d="M12 3.500c3.500 4.500 6 7.500 6 10.500a6 6 0 01-12 0c0-3 2.500-6 6-10.500z"/>' },
  recap: { bg: '#1d1d1f', d: '<path d="M5 20V11M12 20V5M19 20v-7"/>' },
  medicine: { bg: '#2fbf71', d: '<path d="M10.500 20.500a5 5 0 01-7-7l6-6a5 5 0 017 7zM7 10l7 7"/>' },
  streak: { bg: '#ff6a13', d: '<path d="M12 3c1 4 5 5.500 5 10a5 5 0 01-10 0c0-2.500 1.500-3.500 2-5.500 1.500 1 2 2.500 2 2.500S12 7 12 3z"/>' },
  sip: { bg: '#b9773f', d: '<path d="M5 8h12v6a6 6 0 01-12 0zM17 10h1.500a2.500 2.500 0 010 5H17"/>' },
  squad: { bg: '#8b74ff', d: '<path d="M6.500 3.500l3 4-2 2c1.200 2.500 3 4.300 5.500 5.500l2-2 4 3c-.500 3-3.500 3.500-6.500 2C8 16 5.500 13.500 4 9.500c-1.500-3 -1-6 2.500-6z"/>' },
  cards: { bg: '#1d1d1f', d: '<rect x="4" y="6" width="12" height="15" rx="2"/><path d="M8 3h10a2 2 0 012 2v12"/>' },
};

function Item({ it, first }: { it: InboxItem; first: boolean }) {
  const { c } = useTheme();
  const markRead = useInbox((s) => s.markRead);
  // Kinds without an icon yet (D12) show the manifest one until this screen is redrawn.
  const k = KIND[it.kind as PingKind] ?? KIND.manifest;
  return (
    <Pressable onPress={() => { markRead(it.id); go(it.to); }} accessibilityRole="link"
      style={{ paddingVertical: 12, flexDirection: 'row', gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: k.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={k.d} size={22} color="#ffffff" sw={2} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
          <T w={600} style={{ flex: 1 }}>{it.title}</T>
          <T size={13} color="sub">{it.when}</T>
        </View>
        <T size={15} lh={20} color="sub">{it.body}</T>
      </View>
      {!it.read ? <View accessibilityLabel="New" style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: BADGE, marginTop: 6 }} /> : null}
    </Pressable>
  );
}

export default function Inbox() {
  const items = useInbox((s) => s.items);
  const markAllRead = useInbox((s) => s.markAllRead);
  const unread = items.filter((i) => !i.read).length;
  const today = items.filter((i) => !i.earlier);
  const earlier = items.filter((i) => i.earlier);
  const on = usePings((s) => Object.values(s.on).filter(Boolean).length);
  return (
    <Screen gap={12} header={<Header title="Notifications" sub={unread ? `${unread} new` : 'All caught up'} back={{ label: 'Today', to: 'Main' }} right={<TextBtn label="Mark all read" onPress={markAllRead} />} />}>
      {today.length ? <Section title="Today" /> : null}
      {today.length ? <Card padH={16} padV={0}>{today.map((it, i) => <Item key={it.id} it={it} first={i === 0} />)}</Card> : null}
      {earlier.length ? <Section title="Earlier" /> : null}
      {earlier.length ? <Card padH={16} padV={0}>{earlier.map((it, i) => <Item key={it.id} it={it} first={i === 0} />)}</Card> : null}
      <Group rows={[{ lead: 'gear' as IconName, title: 'Pick what pings you', trail: `${on} on`, to: 'Pings' }]} />
    </Screen>
  );
}
