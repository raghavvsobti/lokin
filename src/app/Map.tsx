import '@/features/squad/selectors';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Linking, PanResponder, ScrollView, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { addressOf, askLocation, findPlace, firstFix, watchFix, type Fix } from '@/features/places/geo';
import { cityOf, useCities } from '@/features/places/cities';
import { EARTH_UNDER, pitchFor } from '@/features/places/globe';
import { LiveMap, type FriendPin, type LiveMapRef, type MapMode } from '@/features/places/LiveMap';
import { aimAbove, distanceM, distanceText, fitTarget, friendLines, geoKey, findPeople, groupLabel, groupPins, needsGeocode, nearestSaved, popDelay, shareText, zoomFor, type Spot } from '@/features/places/logic';
import { CenterPin } from '@/features/places/Pin';
import { usePlaces, type PlaceKind } from '@/features/places/store';
import { daysSinceCall, openWhatsApp, statusLine } from '@/features/squad/logic';
import { callWays } from '@/features/squad/links';
import { Face } from '@/features/squad/parts';
import { SPANS, useSquad } from '@/features/squad/store';
import { haptic } from '@/lib/haptics';
import { live } from '@/lib/record';
import { go } from '@/lib/routes';
import { useSettings } from '@/lib/settings';
import { useStat } from '@/lib/stats';
import { dayKey, now } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, Field, Group, Header, Icon, Note, Press, Screen, Section, Seg, T, toast, shareOut } from '@/ui';
import { openUrl } from '@/lib/open-url';

/** Before the first fix the map shows the whole Earth, turned to where most of the squad tends to be. */
const WORLD = { lat: 22, lng: 48, zoom: 1.2 };
/** City level: close enough to see the city, far enough to see its neighbours. */
const CITY_ZOOM = 11;
/** A shared bubble opens a little closer than the city, so the list has the place behind it. */
const CROWD_ZOOM = 12.5;
/** One person: right down among the buildings of the place saved for them. */
const PERSON_ZOOM = 15;
/** Closer than this a dropped pin can name a street. Further out it would only name a country. */
const PIN_FROM = 5;
/** How far above the middle a picked bubble should sit, so the card under it does not cover it. */
const CARD_LIFT = 130;
/** The floating tab bar sits under the sheet. */
const NAV = 96;
const SEARCH = 76;

/**
 * "Where y’all at". A full-height live map with your squad on it as avatar bubbles, like a
 * snap map, except honest: a friend sits in the city you saved for them, not where they are.
 * The map slides under a centre pin that names the address, your own bubble pulses and glides,
 * and a bottom sheet (peek or open) holds the address card, places, friends and sharing.
 * Location is asked for only when you tap Find me. Live sharing still needs squad accounts.
 */
export default function MapScreen() {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const span = useSquad((s) => s.span);
  const people = useSquad((s) => s.people);
  const calls = useSquad((s) => s.calls);
  const name = useSettings((s) => s.name);
  const sharingWithMe = useStat('squad.sharingWithMe') ?? 0;
  const saved = usePlaces((s) => s.saved);
  const geo = usePlaces((s) => s.geo);
  const start = useRef(usePlaces.getState().last ?? WORLD).current;

  const map = useRef<LiveMapRef>(null);
  const [me, setMe] = useState<Fix | null>(null);
  const [follow, setFollow] = useState(false);
  const [finding, setFinding] = useState(false);
  const [lifted, setLifted] = useState(false);
  /** The drop pin is out. It only shows when asked for: a pin nobody asked for explains nothing. */
  const [pinning, setPinning] = useState(false);
  const pinningRef = useRef(false);
  const zoomRef = useRef(start.zoom);
  const [mode, setMode] = useState<MapMode>(start.zoom < EARTH_UNDER ? 'earth' : 'streets');
  const [center, setCenter] = useState<Spot | null>(usePlaces.getState().last);
  const [address, setAddress] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  /** The shared bubble that is open, by its leader's id. Its card lists everyone in it. */
  const [crowdId, setCrowdId] = useState<string | null>(null);
  const stop = useRef<() => void>(() => undefined);
  const followRef = useRef(false);
  const lookup = useRef(0);
  const tried = useRef(new Set<string>());

  useEffect(() => { followRef.current = follow; }, [follow]);
  useEffect(() => () => stop.current(), []);

  /* ---------- friends ---------- */

  const folks = useMemo(() => live(people).filter((p) => p.city?.trim()), [people]);
  // A city saved before the app knew every city has no time zone yet. Fill it in, so the midnight
  // wish lands at their midnight. Only ever adds a zone, never changes one.
  const cities = useCities();
  useEffect(() => {
    if (!cities) return;
    for (const p of folks) {
      if (p.tz) continue;
      const tz = cityOf(p.city!)?.tz;
      if (tz) useSquad.getState().updatePerson(p.id, { tz });
    }
  }, [folks, cities]);

  // Each person's city is looked up once and kept. A new city is a new key.
  useEffect(() => {
    const keys = folks.map((p) => geoKey(p.id, p.city!));
    usePlaces.getState().pruneGeo(keys);
    const todo = needsGeocode(folks, usePlaces.getState().geo, tried.current);
    if (!todo.length) return undefined;
    let dead = false;
    void (async () => {
      for (const t of todo) {
        tried.current.add(t.key);
        const hit = await findPlace(t.city);
        if (dead) return;
        if (hit) usePlaces.getState().setGeo(t.key, hit);
      }
    })();
    return () => { dead = true; };
  }, [folks]);

  const friends = useMemo(() => folks.flatMap((p) => {
    const at = geo[geoKey(p.id, p.city!)];
    return at ? [{ id: p.id, name: p.name, city: p.city!.trim(), person: p, lat: at.lat, lng: at.lng }] : [];
  }), [folks, geo]);
  // People in one place share one bubble: "Rohan & Raghav", "Rohan & 10 more".
  const pins = useMemo<FriendPin[]>(() => groupPins(friends).map((g, i) => ({ ...g[0]!, label: groupLabel(g.map((f) => f.name)), ids: g.map((f) => f.id), offset: [0, 0], delay: popDelay(i) })), [friends]);
  const who = friends.find((f) => f.id === picked) ?? null;
  const crowd = pins.find((p) => p.id === crowdId && p.ids.length > 1) ?? null;
  const whoPerson = who ? folks.find((p) => p.id === who.id) ?? null : null;

  /* ---------- the sheet: peek and open ---------- */

  const [box, setBox] = useState(0);
  const [peek, setPeek] = useState(150);
  const [open, setOpen] = useState(false);
  const t = useSharedValue(0);
  const navPad = NAV + insets.bottom;
  const openH = Math.max(280, box - SEARCH - navPad - 16);
  const range = Math.max(0, openH - peek);
  const startT = useRef(0);
  const rangeRef = useRef(range);
  rangeRef.current = range;

  const snap = (to: 0 | 1) => {
    setOpen(to === 1);
    t.value = reduce ? to : withSpring(to, { damping: 20, stiffness: 220 });
  };
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
    onPanResponderGrant: () => { startT.current = t.value; },
    onPanResponderMove: (_, g) => { t.value = Math.min(1, Math.max(0, startT.current - g.dy / Math.max(1, rangeRef.current))); },
    onPanResponderRelease: (_, g) => {
      const moved = Math.abs(g.dy) < 6 && Math.abs(g.dx) < 6;
      const to = moved ? (startT.current > 0.5 ? 0 : 1) : g.vy < -0.3 ? 1 : g.vy > 0.3 ? 0 : t.value > 0.5 ? 1 : 0;
      snap(to);
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [t, reduce]);

  const bodyFade = useAnimatedStyle(() => ({ opacity: Math.min(1, t.value * 2.5) }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - t.value) * range }] }));
  const rideFade = useAnimatedStyle(() => ({ opacity: 1 - t.value }));

  /* ---------- the map ---------- */

  /** Name the spot under the pin. Only while the pin is out. */
  const nameSpot = (at: Spot, zoom: number) => {
    const mine = ++lookup.current;
    setAddress(null);
    // Zoomed out to a country: a pin there means nothing.
    if (zoom < PIN_FROM) { setPending(false); return; }
    setPending(true);
    void addressOf(at).then((line) => { if (lookup.current === mine) { setAddress(line); setPending(false); } });
  };

  const settle = (at: Spot, zoom: number, byUser: boolean) => {
    setLifted(false);
    setCenter(at);
    zoomRef.current = zoom;
    if (byUser) haptic.tap();
    if (zoom >= PIN_FROM) usePlaces.getState().setLast({ ...at, zoom });
    if (pinningRef.current) nameSpot(at, zoom);
  };

  const setPin = (on: boolean) => {
    pinningRef.current = on;
    setPinning(on);
    lookup.current += 1;
    setAddress(null);
    setPending(false);
    if (on && center) nameSpot(center, zoomRef.current);
  };
  const togglePin = () => {
    haptic.tap();
    setPicked(null);
    setCrowdId(null);
    setPin(!pinningRef.current);
  };

  const findMe = async () => {
    setPicked(null);
    setCrowdId(null);
    if (me) { setFollow(true); map.current?.flyTo(me, zoomFor(me.accuracy)); return; }
    setFinding(true);
    const asked = await askLocation();
    if (asked !== 'granted') {
      setFinding(false);
      toast(asked === 'blocked' ? 'Location is blocked for Betterish.' : 'No location, no dot. Your call.', asked === 'blocked' ? { action: { label: 'Settings', onPress: () => void Linking.openSettings() } } : {});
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
    setPicked(null); setCrowdId(null);
    setQuery('');
    Keyboard.dismiss();
    map.current?.flyTo(hit, 15.5);
  };

  /** People matching the search text. Someone with no city on the map opens their profile instead. */
  const found = useMemo(() => findPeople(live(people), query), [people, query]);

  const pickFriend = (id: string) => {
    const f = friends.find((x) => x.id === id);
    if (!f) return;
    haptic.select();
    setCrowdId(null);
    setPicked(id);
    setFollow(false);
    setQuery('');
    Keyboard.dismiss();
    snap(0);
    // Their card covers the lower half, so the camera aims a little south and their bubble shows above it.
    map.current?.flyTo(aimAbove(f, PERSON_ZOOM, CARD_LIFT, pitchFor(PERSON_ZOOM)), PERSON_ZOOM);
  };

  /** A tap on a bubble. One person opens their card. A shared bubble opens the list of who is in it. */
  const pickPin = (id: string) => {
    const pin = pins.find((x) => x.id === id);
    if (!pin) return;
    if (pin.ids.length === 1) { pickFriend(id); return; }
    haptic.select();
    setPicked(null);
    setCrowdId(pin.id);
    setFollow(false);
    snap(0);
    map.current?.flyTo(aimAbove(pin, CROWD_ZOOM, CARD_LIFT, pitchFor(CROWD_ZOOM)), CROWD_ZOOM);
  };

  /** Zoom out or in so every friend and you are on screen. */
  const fit = () => {
    haptic.tap();
    setPicked(null); setCrowdId(null);
    setFollow(false);
    const spots: Spot[] = [...friends, ...(me ? [me] : [])];
    const goal = fitTarget(spots);
    if (goal.kind === 'none') { toast('Nobody to fit yet. Save a city for someone, or tap the target.'); return; }
    if (goal.kind === 'point') { map.current?.flyTo(goal.at, CITY_ZOOM); return; }
    map.current?.fit(goal.bounds, { top: SEARCH + 40, left: 56, right: 56, bottom: peek + navPad + 90 });
  };

  const earth = () => {
    haptic.tap();
    setPicked(null); setCrowdId(null);
    setFollow(false);
    map.current?.earth();
  };

  const ready = pinning && !!center && address !== null;
  const here = ready ? nearestSaved(saved, center) : null;
  const away = me && center ? distanceText(distanceM(me, center)) : null;
  const onMap = friends.length;
  const title = !pinning
    ? (onMap ? `${onMap === 1 ? '1 person' : `${onMap} people`} on the map` : 'Nobody on the map yet')
    : lifted ? 'Let go to drop the pin' : here ? here.label : pending ? 'Finding the address' : address ?? 'Zoom in to pick a spot';
  const hint = pinning ? (away ?? 'Drag the map. The pin stays put.') : onMap ? 'Tap a face, or search a name.' : 'Save a city on someone’s profile.';

  const save = (kind: PlaceKind) => {
    if (!center) return;
    const label = kind === 'Spot' ? (address ?? 'Dropped pin') : kind;
    usePlaces.getState().save({ kind, label, address: address ?? 'Dropped pin', lat: center.lat, lng: center.lng });
    haptic.success?.();
    toast(kind === 'Spot' ? 'Spot saved.' : `${kind} saved.`);
  };
  const send = () => { if (center) void shareOut(shareText(here?.label ?? address ?? 'Meet me here', center)).catch(() => undefined); };

  const fab = { width: 52, height: 52, borderRadius: 26, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' } as const;
  const meInitial = (name.trim()[0] ?? 'Y').toUpperCase();
  const canFit = friends.length > 0 || !!me;

  const lines = who ? friendLines(who.name, who.city, daysSinceCall(calls, who.id, dayKey(now()))) : null;
  const ways = callWays(whoPerson?.phone);
  const callUrl = ways.find((w) => w.key === 'phone')?.url ?? null;

  return (
    <Screen tab="people" scroll={false} style={{ paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 }} header={<Header title="Where y’all at" back={{ label: 'Squad', to: 'People' }} />}>
      <View style={{ flex: 1, backgroundColor: c.land }} onLayout={(e) => setBox(e.nativeEvent.layout.height)}>
        <LiveMap ref={map} start={start} me={me} saved={saved} friends={pins} selectedId={picked ?? crowdId} onPickFriend={pickPin} meInitial={meInitial} dark={dark}
          onMoveStart={() => { setLifted(true); setFollow(false); setPicked(null); setCrowdId(null); }} onSettle={settle} onMode={setMode} />
        {pinning && !who && !crowd && mode !== 'earth' ? <CenterPin lifted={lifted} /> : null}

        <View style={{ position: 'absolute', top: 8, left: 12, right: 12, zIndex: 5, gap: 6 }}>
          <View style={{ minHeight: 52, borderRadius: 26, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.ink, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4 }}>
            <Field value={query} onChangeText={setQuery} placeholder="Search people or places" accessibilityLabel="Search people or places" returnKeyType="search" onSubmitEditing={search} style={{ flexGrow: 1, flexShrink: 1, minHeight: 48 }} />
            {query ? <Press onPress={search} accessibilityRole="button" accessibilityLabel="Search places" style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, backgroundColor: c.ink, justifyContent: 'center' }}><T size={15} lh={20} w={600} color={c.onink}>Go</T></Press> : null}
          </View>
          {query.trim() ? (
            <View testID="search-hits" style={{ borderRadius: 20, backgroundColor: c.card, borderWidth: 1.5, borderColor: c.ink, paddingHorizontal: 6, paddingVertical: 4 }}>
              {found.map((p) => {
                const placed = friends.some((f) => f.id === p.id);
                return (
                  <Press key={p.id} onPress={() => { if (placed) pickFriend(p.id); else go('Person', { id: p.id }); }} accessibilityRole="button"
                    accessibilityLabel={placed ? `${p.name}, show on the map` : `${p.name}, open profile`}
                    style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 6 }}>
                    <Face p={p} size={36} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <T size={16} lh={21} w={600}>{p.name}</T>
                      <T size={14} lh={19} color="sub">{placed ? p.city!.trim() : 'No city saved. Opens their profile.'}</T>
                    </View>
                  </Press>
                );
              })}
              <Press onPress={search} accessibilityRole="button" accessibilityLabel={`Search places for ${query.trim()}`} style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8 }}>
                <View style={{ width: 36, alignItems: 'center' }}><Icon name="pin" size={20} color={c.sub} /></View>
                <T size={15} lh={20} color="sub" style={{ flex: 1 }}>{`Search places for “${query.trim()}”`}</T>
              </Press>
            </View>
          ) : null}
        </View>

        {/* The sheet. Its top edge carries the two round buttons, so they ride up and down with it. */}
        <Animated.View style={[{ position: 'absolute', left: 8, right: 8, bottom: 0, height: openH + navPad, borderRadius: 24, backgroundColor: c.paper, borderWidth: 1.5, borderColor: c.line, overflow: 'visible' }, sheet]}>
          <Animated.View pointerEvents={open ? 'none' : 'box-none'} style={[{ position: 'absolute', right: 4, bottom: '100%', marginBottom: 12, gap: 8 }, rideFade]}>
            {mode === 'earth' ? null : (
              <Press onPress={earth} accessibilityRole="button" accessibilityLabel="See the whole Earth" style={fab}>
                <Icon d='<circle cx="12" cy="12" r="9" fill="none"/><path d="M3 12h18M12 3c3 3.2 3 14.800 0 18M12 3c-3 3.200-3 14.800 0 18" fill="none"/>' size={24} color={c.ink} />
              </Press>
            )}
            {mode === 'earth' ? null : (
              <Press onPress={togglePin} accessibilityRole="button" accessibilityLabel={pinning ? 'Put the pin away' : 'Drop a pin'} accessibilityState={{ selected: pinning }} style={[fab, pinning ? { backgroundColor: c.ink } : null]}>
                <Icon name="pin" size={24} color={pinning ? c.onink : c.ink} />
              </Press>
            )}
            {canFit ? (
              <Press onPress={fit} accessibilityRole="button" accessibilityLabel="Fit everyone" style={fab}>
                <Icon d='<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none"/><circle cx="12" cy="12" r="2.4"/>' size={24} color={c.ink} />
              </Press>
            ) : null}
            <Press onPress={findMe} accessibilityRole="button" accessibilityLabel={follow ? 'Following you' : 'Find me'} accessibilityState={{ selected: follow }} style={[fab, follow ? { backgroundColor: c.ink } : null]}>
              {finding ? <ActivityIndicator color={c.ink} /> : <Icon d='<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.5" fill="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" fill="none"/>' size={24} color={follow ? c.onink : c.ink} />}
            </Press>
          </Animated.View>

          <View onLayout={(e) => setPeek(Math.ceil(e.nativeEvent.layout.height))} {...pan.panHandlers}
            accessible accessibilityRole="adjustable" accessibilityLabel={open ? 'Close the sheet' : 'Open the sheet'}
            accessibilityActions={[{ name: 'increment', label: 'Open' }, { name: 'decrement', label: 'Close' }]}
            onAccessibilityAction={(e) => snap(e.nativeEvent.actionName === 'increment' ? 1 : 0)}
            style={{ paddingHorizontal: 18, paddingBottom: 14 }}>
            <View style={{ minHeight: 28, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: c.line }} />
            </View>
            <T size={22} lh={28} w={700} title em={-0.01}>{title}</T>
            <T size={15} lh={20} color="sub" style={{ marginTop: 2 }}>{hint}</T>
          </View>

          {/* Closed, the first row of the body used to show through the floating bar. It fades in as the sheet opens. */}
          <Animated.View style={[{ flex: 1 }, bodyFade]}>
          <ScrollView scrollEnabled={open} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flex: 1 }}
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 112 + insets.bottom, gap: 16 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {!pinning ? (
                <Btn kind="s" label="Drop a pin to save a spot" onPress={() => { snap(0); if (mode === 'earth') toast('Zoom in first. A pin on the whole Earth names nothing.'); else setPin(true); }} />
              ) : here ? (
                <Btn kind="s" label={`Remove ${here.kind === 'Spot' ? 'this spot' : here.label}`} onPress={() => usePlaces.getState().remove(here.id)} />
              ) : (
                <>
                  <Btn kind="s" label="Save as Home" disabled={!ready} onPress={() => save('Home')} />
                  <Btn kind="s" label="Save as Work" disabled={!ready} onPress={() => save('Work')} />
                  <Btn kind="s" label="Save spot" disabled={!ready} onPress={() => save('Spot')} />
                </>
              )}
              {pinning ? <Btn label="Send this spot" disabled={!ready} onPress={send} /> : null}
            </View>

            <Section title="On the map" />
            {friends.length ? (
              <Group rows={friends.map((f) => ({
                key: f.id, lead: <Face p={f.person} size={36} />, title: f.name, sub: f.city,
                trail: me ? distanceText(distanceM(me, f)) : undefined,
                onPress: () => pickFriend(f.id),
              }))} />
            ) : (
              <Card><T size={15} lh={20} color="sub">Nobody yet. Give someone a city on their profile and they show up here.</T></Card>
            )}
            <Note>Friends sit in the city you saved for them. It is not where they are right now.</Note>

            {saved.length ? (
              <>
                <Section title="Your places" />
                <Group rows={saved.map((p) => ({
                  lead: 'pin' as const, title: p.label, sub: p.kind === 'Spot' ? undefined : p.address,
                  trail: me ? distanceText(distanceM(me, p)) : undefined,
                  onPress: () => { setFollow(false); setPicked(null); setCrowdId(null); snap(0); map.current?.flyTo(p, 16); },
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
          </Animated.View>
        </Animated.View>

        {who && whoPerson && lines ? (
          <View testID="friend-card" style={{ position: 'absolute', left: 8, right: 8, bottom: navPad + peek + 10 }}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Face p={whoPerson} size={52} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={20} lh={26} w={700} title>{lines.title}</T>
                  <T size={15} lh={20} color="sub">{lines.where}</T>
                  <T size={15} lh={20} color="sub">{lines.last}</T>
                </View>
                <Press onPress={() => setPicked(null)} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon d='<path d="M6 6l12 12M18 6L6 18" fill="none"/>' size={20} color={c.sub} />
                </Press>
              </View>
              <T size={14} lh={19} color="sub" style={{ marginTop: 10 }}>{lines.honest}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                <Btn label="WhatsApp" disabled={!whoPerson.phone} onPress={() => { void openWhatsApp('', whoPerson.phone); }} />
                <Btn kind="s" label="Call" disabled={!callUrl} onPress={() => { if (callUrl) void openUrl(callUrl).catch(() => undefined); }} />
                <Btn kind="s" label="Open profile" onPress={() => go('Person', { id: whoPerson.id })} />
              </View>
              {whoPerson.phone ? null : <T size={14} lh={19} color="sub" style={{ marginTop: 8 }}>Add their number on their profile to message or call.</T>}
            </Card>
          </View>
        ) : null}
        {crowd && !who ? (
          <View testID="crowd-card" style={{ position: 'absolute', left: 8, right: 8, bottom: navPad + peek + 10, maxHeight: Math.max(220, box - SEARCH - navPad - peek - 40) }}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T size={20} lh={26} w={700} title>{crowd.label}</T>
                  <T size={15} lh={20} color="sub">{`${crowd.ids.length} people in ${crowd.city}`}</T>
                </View>
                <Press onPress={() => setCrowdId(null)} accessibilityRole="button" accessibilityLabel="Close" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon d='<path d="M6 6l12 12M18 6L6 18" fill="none"/>' size={20} color={c.sub} />
                </Press>
              </View>
              <ScrollView style={{ maxHeight: 260, marginTop: 10 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Group rows={friends.filter((f) => crowd.ids.includes(f.id)).map((f) => ({ key: f.id, lead: <Face p={f.person} size={36} />, title: f.name, sub: f.city, onPress: () => pickFriend(f.id) }))} />
              </ScrollView>
            </Card>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
