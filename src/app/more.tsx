import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { featureOf, isOn, sections } from '@/features/discover/catalog';
import { MoreGrid } from '@/features/discover/MoreGrid';
import { QuickGrid } from '@/features/quick/QuickGrid';
import { useDiscover } from '@/features/discover/store';
import { go } from '@/lib/routes';
import { useTheme } from '@/theme';
import { Bento, Cell, useBp } from '@/features/bento/Grid';
import { Tile } from '@/features/bento/Tile';
import { Group, Icon, Note, Screen, Section, T, TabHeader } from '@/ui';

/** Artboard: design/screens/More.dc.html (More tab root). */

export default function More() {
  const { c } = useTheme();
  const off = useDiscover((s) => s.off);
  const pins = useDiscover((s) => s.pins);
  const areas = useMemo(() => sections(off), [off]);
  const pinned = useMemo(() => pins.filter((id) => isOn(off, id)).flatMap((id) => { const f = featureOf(id); return f ? [f] : []; }), [pins, off]);
  const bp = useBp();
  const search = (
    <Pressable onPress={() => go('Search')} accessibilityRole="button" accessibilityLabel="Search Betterish"
      style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, backgroundColor: c.fill, opacity: pressed ? 0.7 : 1 })}>
      <Icon name="find" size={22} color="sub" />
      <View style={{ flex: 1, minWidth: 0 }}><T color="sub" lh={22}>Search Betterish</T></View>
    </Pressable>
  );
  const pinNote = <Note>Hold a tile to pin it. Pins show on Today.</Note>;
  if (bp !== 'phone') {
    return (
      <Screen tab="more" header={<TabHeader title="More" sub="Everything in Betterish, one tap away." />}>
        <Bento>
          <Cell span={3}>{search}</Cell>
          <Cell span={3}><View style={{ gap: 12 }}><Section title="Quick actions" /><QuickGrid /></View></Cell>
          {pinned.length ? <Cell span={3}><Tile><Section title="Pinned" /><MoreGrid items={pinned} pins={pins} />{pinNote}</Tile></Cell> : null}
          {areas.map((a) => <Cell key={a.area} span={3}><Tile><Section title={a.label} /><MoreGrid items={a.items} pins={pins} /></Tile></Cell>)}
          {pinned.length ? null : <Cell span={3}>{pinNote}</Cell>}
          <Cell span={3}><Group rows={[{ lead: 'check', title: 'Your Betterish', sub: off.length ? `${off.length} switched off` : 'Everything is on', to: 'Yours' }]} /></Cell>
        </Bento>
      </Screen>
    );
  }
  return (
    <Screen tab="more" header={<TabHeader title="More" sub="Everything in Betterish, one tap away." />}>
      <Pressable onPress={() => go('Search')} accessibilityRole="button" accessibilityLabel="Search Betterish"
        style={({ pressed }) => ({ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, backgroundColor: c.fill, opacity: pressed ? 0.7 : 1 })}>
        <Icon name="find" size={22} color="sub" />
        <View style={{ flex: 1, minWidth: 0 }}><T color="sub" lh={22}>Search Betterish</T></View>
      </Pressable>
      <Section title="Quick actions" />
      <QuickGrid />
      {pinned.length ? <Section title="Pinned" /> : null}
      {pinned.length ? <MoreGrid items={pinned} pins={pins} /> : null}
      {pinned.length ? <Note>Hold a tile to pin it. Pins show on Today.</Note> : null}
      {areas.map((a) => (
        <View key={a.area} style={{ gap: 16 }}>
          <Section title={a.label} />
          <MoreGrid items={a.items} pins={pins} />
        </View>
      ))}
      {pinned.length ? null : <Note>Hold a tile to pin it. Pins show on Today.</Note>}
      <Group rows={[{ lead: 'check', title: 'Your Betterish', sub: off.length ? `${off.length} switched off` : 'Everything is on', to: 'Yours' }]} />
    </Screen>
  );
}
