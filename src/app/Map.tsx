import '@/features/squad/selectors';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addressOf, askLocation, findPlace, firstFix, watchFix, type Fix } from '@/features/places/geo';
import { LiveMap, type LiveMapRef } from '@/features/places/LiveMap';
import { distanceM, distanceText, nearestSaved, shareText, zoomFor, type Spot } from '@/features/places/logic';
import { CenterPin } from '@/features/places/Pin';
import { usePlaces, type PlaceKind } from '@/features/places/store';
import { statusLine } from '@/features/squad/logic';
import { SPANS, useSquad } from '@/features/squad/store';
import { haptic } from '@/lib/haptics';
import { useStat } from '@/lib/stats';
import { useTheme } from '@/theme';
import { Btn, Card, Field, Group, Header, Icon, Note, Press, Screen, Section, Seg, T, toast } from '@/ui';

/** Before the first fix the map shows the whole world. */
const WORLD = { lat: 20, lng: 30, zoom: 2 };

/**
 * "Where y’all at". A live map that works like a ride app: the map slides under a pin that
 * stays in the middle, the pin names the address it lands on, and your own dot pulses and
 * glides as you move. Location is asked for only when you tap Find me. Sharing your live
 * spot with the squad still needs squad accounts, so that part stays off.
 */
export default function MapScreen() {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const span = useSquad((s) => s.span);
  const sharingWithMe = useStat('squad.sharingWithMe') ?? 0;
  const saved = usePlaces((s) => s.saved);
  const start = useRef(usePlaces.getState().last ?? WORLD).current;

  const map = useRef<LiveMapRef>(null);
  const [me, setMe] = useState<Fix | null>(null);
  const [follow, setFollow] = useState(false);
  const [finding, setFinding] = useState(false);
  const [lifted, setLifted] = useState(false);
  const [center, setCenter] = useState<Spot | null>(usePlaces.getState().last);
  const [address, setAddress] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [touching, setTouching] = useState(false);
  const stop = useRef<() => void>(() => undefined);
  const followRef = useRef(false);
  const lookup = useRef(0);

  useEffect(() => { followRef.current = follow; }, [follow]);
  useEffect(() => () => stop.current(), []);

  const settle = (at: Spot, zoom: number, byUser: boolean) => {
    setLifted(false);
    setCenter(at);
    if (byUser) haptic.tap();
    const mine = ++lookup.current;
    setAddress(null);
    // Zoomed out to a country: a pin there means nothing.
    if (zoom < 5) { setPending(false); return; }
    usePlaces.getState().setLast({ ...at, zoom });
    setPending(true);
    void addressOf(at).then((line) => { if (lookup.current === mine) { setAddress(line); setPending(false); } });
  };

  const findMe = async () => {
    if (me) { setFollow(true); map.current?.flyTo(me, zoomFor(me.accuracy)); return; }
    setFinding(true);
    const asked = await askLocation();
    if (asked !== 'granted') {
      setFinding(false);
      toast(asked === 'blocked' ? 'Location is blocked for lokin.' : 'No location, no dot. Your call.', asked === 'blocked' ? { action: { label: 'Settings', onPress: () => void Linking.openSettings() } } : {});
      return;
    }
    const fix = await firstFix();
    setFinding(false);
    if (!fix) { toast('Could not find you. Step outside or try again.'); return; }
    setMe(fix);
    setFollow(true);
    map.current?.flyTo(fix, zoomFor(fix.accuracy));
    stop.current = await watchFix((f) => {
      setMe(f);
      if (followRef.current) map.current?.flyTo(f);
    });
  };

  const search = async () => {
    const hit = await findPlace(query);
    if (!hit) { toast('Found nothing by that name.'); return; }
    setFollow(false);
    map.current?.flyTo(hit, 15.5);
  };

  const ready = !!center && address !== null;
  const here = ready ? nearestSaved(saved, center) : null;
  const title = lifted ? 'Let go to drop the pin' : here ? here.label : pending ? 'Finding the address' : address ?? 'Zoom in to pick a spot';
  const away = me && center ? distanceText(distanceM(me, center)) : null;

  const save = (kind: PlaceKind) => {
    if (!center) return;
    const label = kind === 'Spot' ? (address ?? 'Dropped pin') : kind;
    usePlaces.getState().save({ kind, label, address: address ?? 'Dropped pin', lat: center.lat, lng: center.lng });
    haptic.success?.();
    toast(kind === 'Spot' ? 'Spot saved.' : `${kind} saved.`);
  };
  const send = () => { if (center) void Share.share({ message: shareText(here?.label ?? address ?? 'Meet me here', center) }).catch(() => undefined); };

  const fab = { width: 52, height: 52, borderRadius: 26, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' } as const;

  return (
    <Screen tab="people" scroll={false} style={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }} header={<Header title="Where y’all at" back={{ label: 'Squad', to: 'People' }} />}>
      <ScrollView scrollEnabled={!touching} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 112 + insets.bottom, gap: 16 }}>
        <View onTouchStart={() => setTouching(true)} onTouchEnd={() => setTouching(false)} onTouchCancel={() => setTouching(false)}
          style={{ height: 420, borderRadius: 24, borderWidth: 1.5, borderColor: c.line, overflow: 'hidden', backgroundColor: c.land }}>
          <LiveMap ref={map} start={start} me={me} saved={saved} dark={dark}
            onMoveStart={() => { setLifted(true); setFollow(false); }} onSettle={settle} />
          <CenterPin lifted={lifted} />
          <View style={{ position: 'absolute', top: 12, left: 12, right: 12, minHeight: 52, borderRadius: 26, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4 }}>
            <Field value={query} onChangeText={setQuery} placeholder="Search a place" accessibilityLabel="Search a place" returnKeyType="search" onSubmitEditing={search} style={{ flexGrow: 1, flexShrink: 1, minHeight: 48 }} />
            {query ? <Press onPress={search} accessibilityRole="button" accessibilityLabel="Search" style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: c.ink, justifyContent: 'center' }}><T size={15} lh={20} w={600} color={c.onink}>Go</T></Press> : null}
          </View>
          <View style={{ position: 'absolute', right: 12, bottom: 12 }}>
            <Press onPress={findMe} accessibilityRole="button" accessibilityLabel={follow ? 'Following you' : 'Find me'} accessibilityState={{ selected: follow }} style={[fab, follow ? { backgroundColor: c.ink } : null]}>
              {finding ? <ActivityIndicator color={c.ink} /> : <Icon d='<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.5" fill="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" fill="none"/>' size={24} color={follow ? c.onink : c.ink} />}
            </Press>
          </View>
        </View>

        <Card>
          <T size={22} lh={28} w={700} title em={-0.01}>{title}</T>
          <T size={15} lh={20} color="sub" style={{ marginTop: 2 }}>{away ?? (me ? 'Drag the map. The pin stays put.' : 'Tap the target to find yourself.')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            {here ? (
              <Btn kind="s" label={`Remove ${here.kind === 'Spot' ? 'this spot' : here.label}`} onPress={() => usePlaces.getState().remove(here.id)} />
            ) : (
              <>
                <Btn kind="s" label="Save as Home" disabled={!ready} onPress={() => save('Home')} />
                <Btn kind="s" label="Save as Work" disabled={!ready} onPress={() => save('Work')} />
                <Btn kind="s" label="Save spot" disabled={!ready} onPress={() => save('Spot')} />
              </>
            )}
            <Btn label="Send this spot" disabled={!ready} onPress={send} />
          </View>
        </Card>

        {saved.length ? (
          <>
            <Section title="Your places" />
            <Group rows={saved.map((p) => ({
              lead: 'pin' as const, title: p.label, sub: p.kind === 'Spot' ? undefined : p.address,
              trail: me ? distanceText(distanceM(me, p)) : undefined,
              onPress: () => { setFollow(false); map.current?.flyTo(p, 16); },
            }))} />
          </>
        ) : null}

        <Section title="Live with the squad" />
        <Card>
          <T size={22} lh={28} w={700} title em={-0.01}>Share my location</T>
          {/* P1 has no grants, so nobody is ever listed. */}
          <T size={15} lh={20} color="sub">{statusLine([], span)}</T>
        </Card>
        <Seg options={SPANS} value={span} onChange={(v) => useSquad.getState().setSpan(v)} />
        <View style={{ opacity: 0.5 }}>
          <Btn label="Start sharing" onPress={() => {}} disabled />
        </View>
        <T size={14} lh={19} color="sub">Sharing arrives with squad accounts.</T>
        <Section title="Sharing with you" />
        <Group rows={[{ title: sharingWithMe ? `${sharingWithMe} sharing` : 'Nobody yet' }]} />
        <Note>Map data from OpenStreetMap. The map loads from the internet. Your saved places stay on this phone.</Note>
      </ScrollView>
    </Screen>
  );
}
