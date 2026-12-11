import '@/features/shell/selectors';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { KIND_LOOK } from '@/features/shell/kindIcons';
import { groupItems, recordExists, whenLabel } from '@/features/shell/inboxFormat';
import { clearAll, markAllRead, markOpened, removeItem, unremoveItem, useInbox, type InboxItem } from '@/lib/inbox';
import { Rise } from '@/features/today/Rise';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { useDayKey, useNow } from '@/lib/time';
import { BADGE, useTheme } from '@/theme';
import { Card, ConfirmSheet, EmptyState, Group, Header, Icon, Screen, Section, T, toast, type IconName } from '@/ui';

/** Artboard: design/screens/Inbox.dc.html */

function Item({ it, first, now }: { it: InboxItem; first: boolean; now: number }) {
  const { c } = useTheme();
  const look = KIND_LOOK[it.kind] ?? KIND_LOOK.brief;
  const unread = it.readAt === null;
  const when = whenLabel(it.receivedAt, now);

  const open = () => {
    markOpened(it.id);
    if (it.params?.id && !recordExists(it.params.id)) return toast('That item is gone.');
    go(it.to, it.params);
  };
  const del = () => {
    removeItem(it.id);
    toast('Notification removed.', { action: { label: 'Undo', onPress: () => unremoveItem(it.id) } });
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: first ? 0 : 1, borderTopColor: c.line }}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={`${it.title}, ${when}, ${it.body}.${unread ? ' Unread.' : ''}`}
        style={{ flex: 1, minHeight: 64, paddingVertical: 12, flexDirection: 'row', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: look.bg, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={look.icon} size={22} color="#ffffff" sw={2} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
            <T w={unread ? 700 : 600} style={{ flex: 1 }}>{it.title}</T>
            <T size={14} lh={19} color="sub">{when}</T>
          </View>
          <T size={15} lh={20} color="sub">{it.body}</T>
        </View>
        {unread ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: BADGE, marginTop: 6 }} /> : null}
      </Pressable>
      <Pressable onPress={del} accessibilityRole="button" accessibilityLabel={`Remove ${it.title}`} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="cross" size={18} color="sub" />
      </Pressable>
    </View>
  );
}

export default function Inbox() {
  const { c } = useTheme();
  const items = useInbox((s) => s.items);
  const today = useDayKey();
  const now = useNow();
  const unread = useStat('inbox.unread') ?? 0;
  const on = useStat('pings.onCount') ?? 0;
  const [confirm, setConfirm] = useState(false);
  const groups = groupItems(items, today);
  const any = groups.length > 0;

  return (
    <Screen gap={12} header={<Header title="Notifications" sub={!any ? 'Nothing yet' : unread ? `${unread} new` : 'All caught up'} back={{ label: 'Today', to: 'Main' }}
      right={(
        <Pressable onPress={() => { markAllRead(); toast('All marked read'); }} disabled={unread === 0} accessibilityRole="button" accessibilityState={{ disabled: unread === 0 }}
          style={{ minHeight: 44, paddingHorizontal: 4, justifyContent: 'center', opacity: unread === 0 ? 0.4 : 1 }}>
          <T color={c.ink}>Mark all read</T>
        </Pressable>
      )} />}>
      {any ? null : <EmptyState icon="bell" title="Quiet in here." body="Pings you get show up here. For now it is just you." action={{ label: 'Pick what pings you', to: 'Pings' }} />}
      {groups.map((g, gi) => (
        <Rise key={g.id} i={gi} style={{ gap: 12 }}>
          <Section title={g.title} />
          <Card padH={16} padV={0}>{g.items.map((it, i) => <Item key={it.id} it={it} first={i === 0} now={now} />)}</Card>
        </Rise>
      ))}
      {any ? (
        <Group rows={[
          { lead: 'gear' as IconName, title: 'Pick what pings you', trail: `${on} on`, to: 'Pings' },
          { lead: 'bin' as IconName, title: 'Clear all', onPress: () => setConfirm(true) },
        ]} />
      ) : null}
      <ConfirmSheet open={confirm} title="Clear all notifications?" confirmLabel="Clear all" danger onConfirm={() => { setConfirm(false); clearAll(); }} onCancel={() => setConfirm(false)} />
    </Screen>
  );
}
