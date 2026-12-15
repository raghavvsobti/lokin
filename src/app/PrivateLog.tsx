import { Pressable, View } from 'react-native';

import { activeTrackers, entriesOf, liveTrackers } from '@/features/private/logic';
import { logNow, PrivateFrame, TrackerIcon, trackerLine } from '@/features/private/ui';
import { usePrivate, type Tracker } from '@/features/private/store';
import { go } from '@/lib/routes';
import { useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, EmptyState, Icon, IconBtn, T } from '@/ui';

/** Artboard: design/screens/PrivateLog.dc.html. The list of trackers, behind the phone's unlock. */

function TrackerCard({ t }: { t: Tracker }) {
  const entries = usePrivate((s) => s.entries);
  const today = useDayKey();
  return (
    <Card padH={14} padV={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Pressable onPress={() => go('PrivateTracker', { id: t.id })} accessibilityRole="button" accessibilityLabel={`${t.name}, open`}
        style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <TrackerIcon icon={t.icon} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T w={600}>{t.name}</T>
          <T size={15} lh={20} color="sub">{trackerLine(t, entries, today)}</T>
        </View>
      </Pressable>
      <Btn label="Log" onPress={() => logNow(t)} style={{ minWidth: 84, minHeight: 52 }} />
    </Card>
  );
}

function List() {
  const { c } = useTheme();
  const all = usePrivate((s) => s.trackers);
  const trackers = activeTrackers(all);
  const archived = liveTrackers(all).filter((t) => t.archived);
  return (
    <>
      <T size={14} lh={19} color="sub">Nothing here shows up in search, recaps or reminders.</T>
      {trackers.length === 0 ? <EmptyState icon="lock" title="No trackers yet" body="Add one to start a log." action={{ label: 'Add a tracker', to: 'PrivateAdd' }} /> : null}
      {trackers.map((t) => <TrackerCard key={t.id} t={t} />)}
      {trackers.length > 0 ? (
        <Pressable onPress={() => go('PrivateAdd')} accessibilityRole="button" accessibilityLabel="Add a tracker"
          style={{ minHeight: 56, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="plus" size={22} />
          <T w={600}>Add a tracker</T>
        </Pressable>
      ) : null}
      {trackers.length > 0 ? <T size={13} lh={18} color="sub" center>Tap a card for the week, your goal and earlier times.</T> : null}
      {archived.length > 0 ? (
        <View style={{ gap: 8 }}>
          <T w={600}>Archived</T>
          {archived.map((t) => (
            <Pressable key={t.id} onPress={() => go('PrivateAdd', { id: t.id })} accessibilityRole="button" accessibilityLabel={`${t.name}, archived, open`}
              style={{ minHeight: 52, paddingHorizontal: 14, borderRadius: 18, backgroundColor: c.card, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <TrackerIcon icon={t.icon} size={36} />
              <T style={{ flex: 1, minWidth: 0 }}>{t.name}</T>
            </Pressable>
          ))}
        </View>
      ) : null}
    </>
  );
}

export default function PrivateLog() {
  return (
    <PrivateFrame title="Private log" sub="Only you can open this" back={{ label: 'Glow', to: 'Health' }} right={<IconBtn icon="plus" label="Add a tracker" to="PrivateAdd" />}>
      <List />
    </PrivateFrame>
  );
}
