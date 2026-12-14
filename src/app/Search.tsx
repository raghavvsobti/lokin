import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { collect } from '@/features/search/collect';
import { rank, showAllLabel, tokens, visible, type Item } from '@/features/search/logic';
import { MoreRow, Pad, QuickChip, ResultRow } from '@/features/search/parts';
import { QUICK } from '@/features/search/screens';
import { useSearch, type Recent } from '@/features/search/store';
import { useDebounced } from '@/features/search/useDebounced';
import { useDiscover } from '@/features/discover/store';
import { isOn } from '@/features/discover/catalog';
import { useLists } from '@/features/lists/store';
import { go } from '@/lib/routes';
import { now } from '@/lib/time';
import { Card, Enter, Field, Group, Header, Icon, Press, Screen, Section, T } from '@/ui';

/** Artboard: design/screens/Search.dc.html */

/** Open a result: remember it, point Lists at the right tab, go. The row's Press gives the haptic tap. */
function open(it: Pick<Item, 'key' | 'kind' | 'title' | 'sub' | 'icon' | 'to' | 'params' | 'seg'>) {
  useSearch.getState().opened({ ...it, at: now() }, now());
  if (it.seg) useLists.getState().setSeg(it.seg);
  go(it.to, it.params);
}

export default function Search() {
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const term = useDebounced(q, 120);
  const recent = useSearch((s) => s.recent);
  // Read once when the screen opens: the stores do not change while you type.
  const off = useDiscover((s) => s.off);
  const items = useMemo(() => collect(off), [off]);
  const typed = tokens(term).length > 0;
  const groups = useMemo(() => (typed ? rank(items, term, now()) : []), [items, term, typed]);
  const blank = tokens(q).length === 0;
  const waiting = !blank && !typed;
  const browse = { lead: 'list' as const, title: 'Browse everything', sub: 'Every screen in one grid.', onPress: () => go('More') };

  return (
    <Screen header={<Header title="Search" back={{ label: 'Back', to: 'Main' }} />} gap={16}>
      <Card padH={16} padV={4}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60 }}>
        <Icon name="find" size={24} color="sub" />
        <Field value={q} onChangeText={setQ} autoFocus size={20} lh={26} placeholder="Find anything" accessibilityLabel="Find anything" returnKeyType="search" autoCorrect={false} style={{ flex: 1, minWidth: 0, minHeight: 52 }} />
        {q ? (
          <Press onPress={() => { setQ(''); setExpanded({}); }} accessibilityRole="button" accessibilityLabel="Clear search" style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ transform: [{ rotate: '45deg' }] }}><Icon name="plus" size={22} color="sub" /></View>
          </Press>
        ) : null}
        </View>
      </Card>

      {blank ? (
        <>
          <Enter index={0}>
            <Pad>
              <Section title="Recent" />
              {recent.length ? (
                <Card padH={16} padV={2}>
                  {recent.map((r: Recent, i) => (
                    <ResultRow key={r.key} icon={r.icon} title={r.title} sub={r.sub} q="" first={i === 0} label={`${r.title}. ${r.sub}`} onPress={() => open(r)} />
                  ))}
                </Card>
              ) : (
                <Card><T color="sub">Nothing yet. Open something and it shows up here.</T></Card>
              )}
            </Pad>
          </Enter>
          <Enter index={1}>
            <Pad>
              <Section title="Jump to" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {QUICK.filter((k) => isOn(off, k.to)).map((k) => <QuickChip key={k.label} label={k.label} onPress={() => go(k.to)} />)}
              </View>
              <Group rows={[browse]} />
            </Pad>
          </Enter>
        </>
      ) : waiting ? null : groups.length === 0 ? (
        <Enter index={0}>
          <Pad>
            <Card><T color="sub">{`Nothing for “${term.trim()}”. Not even close.`}</T></Card>
            <Group rows={[{ ...browse, sub: 'Nothing found. Browse everything instead.' }]} />
            <Group rows={[{ lead: 'plus', title: 'Add it instead', sub: 'Opens Quick add with what you typed', onPress: () => go('QuickAdd', { text: term.trim() }) }]} />
          </Pad>
        </Enter>
      ) : (
        groups.map((g, gi) => {
          const on = !!expanded[g.kind];
          const more = showAllLabel(g, on);
          return (
            <Enter key={g.kind} index={Math.min(gi, 8)}>
              <Pad>
                <Section title={g.label} right={String(g.total)} />
                <Card padH={16} padV={2}>
                  {visible(g, on).map((h, i) => (
                    <ResultRow key={h.item.key} icon={h.item.icon} title={h.item.title} sub={h.item.sub} q={term} first={i === 0} label={`${h.item.title}. ${h.item.sub}`} onPress={() => open(h.item)} />
                  ))}
                  {more ? <MoreRow label={more} onPress={() => setExpanded((e) => ({ ...e, [g.kind]: true }))} /> : null}
                </Card>
              </Pad>
            </Enter>
          );
        })
      )}
    </Screen>
  );
}
