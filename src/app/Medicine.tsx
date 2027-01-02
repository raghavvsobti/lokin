import { useCallback, useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PillTray } from '@/features/glow/PillTray';
import { useBackGuard } from '@/features/glow/parts';
import { Rise } from '@/features/glow/fx';
import { logDose } from '@/features/medicine/actions';
import { allUses, blocks, flagCounts, isNarrowed, matchedIngredient, peek, purposeText, spokenExpiry, usesOf, type Block, type Query, type Sort } from '@/features/medicine/cabinet';
import { KitBar, KitRow, LogSheet, MedSheet, SortSheet, UsesSheet, type Tone } from '@/features/medicine/KitParts';
import { courseEnded, daysLeft, isExpired, live, sectionOf, takenText, trailOf } from '@/features/medicine/logic';
import { useMedicine, type Med } from '@/features/medicine/store';
import { formatDay, plural } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { usePings } from '@/lib/notify';
import { go } from '@/lib/routes';
import { dayKey, useDayKey } from '@/lib/time';
import { useTheme } from '@/theme';
import { Btn, Card, ConfirmSheet, EmptyState, Header, IconBtn, NavBtn, Note, Screen, Section, T, TextBtn, toast } from '@/ui';

/** Artboard: design/screens/Medicine.dc.html, grown to hold a cabinet of a hundred or more. Safety rules HS-1 to HS-9 bind this screen. */

type Item =
  | { k: 'head'; key: string; title: string; n: number }
  | { k: 'row'; key: string; med: Med; detail: string; trail: string; spoken: string; tone: Tone; first: boolean; last: boolean }
  | { k: 'more'; key: Block['key']; n: number };

/** From this many medicines on, the search and filters show. Fewer fit on one screen. */
const BAR_FROM = 7;
/** Room under the last row for the dock and Flick, the same as `Screen` leaves on a scrolling page. */
const DOCK_ROOM = 180;
/** Pills under Today before "Show all". */
const TRAY = 8;

/** The order you picked holds until the app closes. */
let lastSort: Sort = 'attention';

export default function Medicine() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const day = useDayKey();
  const all = useMedicine((s) => s.meds);
  const doses = useMedicine((s) => s.doses);
  const pingsOn = usePings((s) => s.on.medicine !== false);
  const meds = useMemo(() => live(all), [all]);

  const [view, setView] = useState<Query>({ q: '', use: null, flag: null, sort: lastSort });
  const [openBlocks, setOpenBlocks] = useState<readonly string[]>([]);
  const [sheet, setSheet] = useState<'log' | 'uses' | 'sort' | 'delete' | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  /** The ticked medicines while selecting, or null. */
  const [picked, setPicked] = useState<ReadonlySet<string> | null>(null);
  const list = useRef<FlatList<Item>>(null);

  const change = (p: Partial<Query>) => {
    if (p.sort) lastSort = p.sort;
    setView((v) => ({ ...v, ...p }));
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  /** The last dose logged today, per medicine. One pass over the log, however long it is. */
  const taken = useMemo(() => {
    const out = new Map<string, number>();
    for (const d of doses) if (d.deletedAt === null && dayKey(d.at) === day) out.set(d.medId, Math.max(out.get(d.medId) ?? 0, d.at));
    return out;
  }, [doses, day]);

  // Stored medicine, for the day you need it: one sheet away, never a daily list.
  const tray = meds.filter((m) => m.remindTimes.length || taken.has(m.id)).map((m) => ({ id: m.id, name: m.name, taken: taken.has(m.id) }));
  const allToday = tray.length <= TRAY || openBlocks.includes('today');
  const others = useMemo(() => meds.filter((m) => m.remindTimes.length === 0 && !taken.has(m.id) && !isExpired(m, day) && !courseEnded(m, day)), [meds, taken, day]);

  const uses = useMemo(() => allUses(meds), [meds]);
  const flags = useMemo(() => flagCounts(view.use ? meds.filter((m) => usesOf(m.purpose).some((u) => u.key === view.use)) : meds, day), [meds, view.use, day]);

  // Typing stays ahead of the list: the field redraws first, the rows a moment later.
  const shown = useDeferredValue(view);
  const narrowed = isNarrowed(shown);
  const found = useMemo(() => blocks(meds, shown, day), [meds, shown, day]);
  const items = useMemo(() => {
    const detail = (m: Med): string => {
      const parts: string[] = [];
      if (m.prescribed && m.course && courseEnded(m, day)) parts.push(`Course ended ${formatDay(m.course.endsOn, 'short')}`);
      else if (m.prescribed) parts.push(`Prescribed${m.when ? `. ${m.when}` : ''}`);
      else if (m.purpose.trim()) parts.push(`For ${purposeText(m.purpose)}`);
      const via = shown.q.trim() ? matchedIngredient(m, shown.q) : null;
      if (via) parts.push(`Contains ${via}`);
      if (m.stock !== null && (sectionOf(m, day) === 'replace' || shown.flag === 'low')) parts.push(`${m.stock} left`);
      const at = taken.get(m.id);
      if (at !== undefined) parts.push(takenText(at));
      if (!pingsOn && m.remindTimes.length) parts.push('Reminders are off');
      return parts.join('. ');
    };
    const out: Item[] = [];
    for (const b of found) {
      // While selecting, every row is there to tick.
      const { shown: rows, more } = peek(b, picked !== null || openBlocks.includes(b.key));
      if (b.title) out.push({ k: 'head', key: `h:${b.key}`, title: b.title, n: b.meds.length });
      rows.forEach((m, i) => {
        const d = daysLeft(m, day);
        const text = detail(m);
        const trail = trailOf(m, day);
        const spokenTrail = sectionOf(m, day) === 'low' ? `${trail}. ${spokenExpiry(m, day)}` : spokenExpiry(m, day);
        out.push({
          k: 'row', key: m.id, med: m, detail: text, trail, spoken: [m.name, text, spokenTrail].filter(Boolean).join('. '),
          tone: d !== null && d < 0 ? 'danger' : sectionOf(m, day) === 'fine' ? 'sub' : 'ink', first: i === 0, last: more === 0 && i === rows.length - 1,
        });
      });
      if (more) out.push({ k: 'more', key: b.key, n: b.meds.length });
    }
    return out;
  }, [found, shown, openBlocks, picked !== null, taken, pingsOn, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = found.reduce((n, b) => n + b.meds.length, 0);

  /* ---------- select several ---------- */

  const stop = useCallback(() => setPicked(null), []);
  useBackGuard(picked !== null, stop);
  const toggle = useCallback((id: string) => setPicked((s) => { const n = new Set(s ?? []); if (!n.delete(id)) n.add(id); return n; }), []);
  const selecting = useRef(false);
  selecting.current = picked !== null;
  const press = useCallback((id: string) => (selecting.current ? toggle(id) : setOpenId(id)), [toggle]);
  const hold = useCallback((id: string) => { haptic.tap(); toggle(id); }, [toggle]);
  const ids = picked ? found.flatMap((b) => b.meds.map((m) => m.id)) : [];
  const allIn = picked !== null && ids.length > 0 && ids.every((id) => picked.has(id));
  const drop = (gone: readonly string[], label: string) => {
    const s = useMedicine.getState();
    gone.forEach((id) => s.remove(id));
    haptic.warning();
    toast(`Deleted ${label}`, { action: { label: 'Undo', onPress: () => gone.forEach((id) => useMedicine.getState().restore(id)) }, ms: 8000 });
  };

  const bar = meds.length >= BAR_FROM || isNarrowed(view);
  const clear = () => change({ q: '', use: null, flag: null });
  const typed = shown.q.trim();

  const head = picked !== null ? null : narrowed ? (
    total ? (
      <View style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginHorizontal: 4 }}>
        <T size={15} lh={20} color="sub" accessibilityLiveRegion="polite">{`${total} of ${meds.length}`}</T>
        <TextBtn label="Show all" onPress={clear} />
      </View>
    ) : null
  ) : tray.length || others.length ? (
    <Rise>
      {tray.length ? (
        <View style={{ paddingTop: 4, paddingBottom: 8 }}>
          <View style={{ paddingBottom: 8 }}><Section title="Today" /></View>
          {tray.some((p) => !p.taken) ? <T size={14} lh={19} color="sub" style={{ paddingBottom: 8 }}>Tap a pill when you take it.</T> : null}
          <PillTray pills={allToday ? tray : tray.slice(0, TRAY)} onTake={(id) => { logDose(id); }} />
          {allToday ? null : <View style={{ alignItems: 'center' }}><TextBtn label={`Show all ${tray.length}`} onPress={() => setOpenBlocks((b) => [...b, 'today'])} /></View>}
        </View>
      ) : null}
      {others.length ? (
        <View style={{ paddingTop: tray.length ? 8 : 0, paddingBottom: 8 }}>
          <Btn kind="s" label={tray.length ? 'Took something else from the kit' : 'Log a dose from the kit'} onPress={() => setSheet('log')} />
        </View>
      ) : null}
    </Rise>
  ) : null;

  const empty = meds.length === 0
    ? <EmptyState icon="health" title="Cabinet is bare." body="Add what you keep at home. Copy the dose off the label." action={{ label: 'Add medicine', to: 'MedAdd' }} />
    : (
      <View style={{ gap: 8 }}>
        <EmptyState icon="find" title="Nothing matches." body={typed ? `No medicine, use or ingredient here says "${typed}".` : 'No medicine here fits these filters.'}
          action={typed ? { label: `Add ${typed}`, to: 'MedAdd', params: { name: typed } } : { label: 'Show all', onPress: clear }} />
        {typed ? <View style={{ alignItems: 'center' }}><TextBtn label="Show all" onPress={clear} /></View> : null}
      </View>
    );

  const openMed = openId ? meds.find((m) => m.id === openId) ?? null : null;
  const n = picked?.size ?? 0;
  return (
    // The list runs to the bottom of the page, behind the dock, and keeps its own room under the last row.
    <Screen tab={picked ? undefined : 'health'} scroll={false} gap={0} style={{ paddingBottom: 0 }}
      header={<Header title="Med kit" sub={picked ? `${n} selected` : `${meds.length} in your cabinet`} back={{ label: 'Glow', to: 'Health' }}
        right={picked ? <NavBtn label="Done" onPress={stop} /> : <IconBtn icon="plus" label="Add medicine" to="MedAdd" />} />}
      footer={picked ? (
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 + insets.bottom, backgroundColor: c.paper, borderTopWidth: 1, borderTopColor: c.line }}>
          <Btn kind="s" label={allIn ? 'Select none' : narrowed ? 'Select these' : 'Select all'} style={{ flex: 1 }} onPress={() => setPicked(new Set(allIn ? [] : ids))} />
          <Btn label={n ? `Delete ${n}` : 'Delete'} disabled={!n} style={{ flex: 1 }} bg={n ? c.danger : undefined} color={n ? c.ondanger : undefined} onPress={() => setSheet('delete')} />
        </View>
      ) : undefined}>
      {bar ? <KitBar view={view} uses={uses} flags={flags} onChange={change} onUses={() => setSheet('uses')} onSort={() => setSheet('sort')} /> : null}
      <FlatList
        ref={list}
        testID="kit-list"
        data={items}
        extraData={picked}
        keyExtractor={(it) => (it.k === 'more' ? `m:${it.key}` : it.key)}
        renderItem={({ item }) => {
          if (item.k === 'head') return <View style={{ paddingTop: 12, paddingBottom: 16 }}><Section title={item.title} right={String(item.n)} /></View>;
          if (item.k === 'more') {
            return (
              <Pressable onPress={() => setOpenBlocks((b) => [...b, item.key])} accessibilityRole="button"
                style={({ pressed }) => ({ minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, opacity: pressed ? 0.6 : 1 })}>
                <T size={15} lh={20} w={600}>{`Show all ${item.n}`}</T>
              </Pressable>
            );
          }
          return <KitRow id={item.med.id} name={item.med.name} detail={item.detail} trail={item.trail} spoken={item.spoken} tone={item.tone} first={item.first} last={item.last}
            picked={picked ? picked.has(item.med.id) : null} onPress={press} onHold={hold} />;
        }}
        ListHeaderComponent={head ?? undefined}
        ListEmptyComponent={empty}
        ListFooterComponent={picked || (narrowed && !total) ? undefined : (
          <View style={{ paddingTop: 20, gap: 16 }}>
            {meds.length < BAR_FROM ? (
              <>
                <Section title="Each medicine stores" />
                <Card><T lh={24}>Purpose, label dose, gap between doses, daily maximum, food rule, warnings, stock and expiry.</T></Card>
              </>
            ) : null}
            <Note>You copy the dose from the label or prescription. Betterish never does the maths for you.</Note>
          </View>
        )}
        initialNumToRender={12}
        maxToRenderPerBatch={16}
        windowSize={9}
        showsVerticalScrollIndicator={meds.length >= BAR_FROM}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={{ flex: 1, marginHorizontal: -16 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: picked ? 16 : DOCK_ROOM + insets.bottom }}
      />
      <LogSheet open={sheet === 'log'} onClose={() => setSheet(null)} meds={others} doses={doses} />
      <UsesSheet open={sheet === 'uses'} onClose={() => setSheet(null)} uses={uses} onPick={(use) => change({ use })} />
      <SortSheet open={sheet === 'sort'} onClose={() => setSheet(null)} sort={view.sort} onSort={(sort) => change({ sort })} onSelect={() => setPicked(new Set())} />
      <MedSheet med={openMed} onClose={() => setOpenId(null)} onDelete={(m) => drop([m.id], m.name)} today={day} doses={doses} />
      <ConfirmSheet open={sheet === 'delete'} title={`Delete ${plural(n, 'medicine')}?`} body="Their dose history stays in your log." confirmLabel="Delete" cancelLabel="Keep them" danger
        onCancel={() => setSheet(null)} onConfirm={() => { const gone = [...(picked ?? [])]; setSheet(null); stop(); drop(gone, plural(gone.length, 'medicine')); }} />
    </Screen>
  );
}
