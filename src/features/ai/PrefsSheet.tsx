import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Btn, Chips, Group, Icon, Seg, Sheet, T, Toggles, toast } from '@/ui';

import { visible } from './areas';
import { KeyBox } from './KeyBox';
import { modelName, useAiKeys } from './keys';
import { HEATS, LANGS, useAi } from './store';
import { canSpeak } from './voice';

type Page = 'menu' | 'model' | 'talk' | 'sees' | 'facts';
const TITLES: Record<Page, string> = { menu: 'lokinAi', model: 'Model and key', talk: 'How it talks', sees: 'What it sees', facts: 'What it remembers' };

/** The areas in the order of the tabs, so 30 switches read as five short lists. */
const GROUPS: readonly { name: string; keys: readonly string[] }[] = [
  { name: 'Today', keys: ['habits', 'tasks', 'alarms', 'calendar', 'today', 'goals'] },
  { name: 'Body and mind', keys: ['water', 'glow', 'checkin', 'sips', 'gym', 'medicine', 'journal', 'zen', 'manifest', 'salon'] },
  { name: 'People', keys: ['squad', 'kids', 'memories', 'stories'] },
  { name: 'Brain', keys: ['reading', 'cards', 'words', 'grow', 'screentime', 'scrolllock'] },
  { name: 'Things', keys: ['lists', 'wardrobe', 'supplies', 'gadgets', 'car', 'home'] },
];

/** Every area lands in a group: one added later and not placed above shows under More. */
export function areaGroups(): { name: string; areas: ReturnType<typeof visible> }[] {
  const all = visible([]);
  const placed = new Set(GROUPS.flatMap((g) => g.keys));
  return [
    ...GROUPS.map((g) => ({ name: g.name, areas: g.keys.flatMap((k) => all.filter((a) => a.key === k)) })),
    { name: 'More', areas: all.filter((a) => !placed.has(a.key)) },
  ].filter((g) => g.areas.length > 0);
}

/** lokinAi settings: a short menu, each part on its own page. `start` opens one directly. */
export function PrefsSheet({ open, onClose, start = 'menu' }: { open: boolean; onClose: () => void; start?: Page }) {
  const s = useAi();
  const keys = useAiKeys((x) => x.keys);
  const [page, setPage] = useState<Page>(start);
  const total = visible([]).length;
  const seen = total - s.hide.length;
  const close = () => { setPage(start); onClose(); };

  return (
    <Sheet open={open} onClose={close} title={TITLES[page]}>
      {page !== 'menu' ? (
        <Pressable onPress={() => setPage('menu')} accessibilityRole="button" accessibilityLabel="Back to lokinAi settings" style={{ minHeight: 44, marginTop: -8, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}>
          <Icon name="back" size={20} /><T w={600}>All settings</T>
        </Pressable>
      ) : null}

      {page === 'menu' ? (
        <>
          <Group rows={[
            { title: 'Model and key', sub: modelName(keys, s.provider) ?? 'Add your key to start', onPress: () => setPage('model') },
            { title: 'How it talks', sub: `${s.lang}, ${s.heat.toLowerCase()}`, onPress: () => setPage('talk') },
            { title: 'What it sees', sub: seen === total ? 'Everything except what is sealed' : `${seen} of ${total} parts of lokin`, onPress: () => setPage('sees') },
            { title: 'What it remembers', sub: s.facts.length ? `${s.facts.length} ${s.facts.length === 1 ? 'thing' : 'things'} about you` : 'Nothing yet', onPress: () => setPage('facts') },
          ]} />
          <Toggles rows={[
            { title: 'Flame button', sub: 'On every tab', on: s.bubble, onChange: (bubble) => s.setPrefs({ bubble }) },
            { title: 'Two check-ins a day', sub: 'After lunch and in the evening', on: s.checkins, onChange: (checkins) => s.setPrefs({ checkins }) },
            ...(canSpeak() ? [{ title: 'Read answers out loud', on: s.speak, onChange: (speak: boolean) => s.setPrefs({ speak }) }] : []),
          ]} />
          {s.msgs.length ? <Btn kind="s" label="Clear this chat" color="danger" onPress={() => { s.clearChat(); close(); }} /> : null}
        </>
      ) : null}

      {page === 'model' ? <KeyBox /> : null}

      {page === 'talk' ? (
        <>
          <T w={600}>Language</T>
          <Seg options={LANGS} value={s.lang} onChange={(lang) => s.setPrefs({ lang })} />
          <T w={600}>How hard it goes on you</T>
          <Seg options={HEATS} value={s.heat} onChange={(heat) => s.setPrefs({ heat })} />
          <T size={15} lh={21} color="sub">{s.heat === 'Soft' ? 'Gentle. No teasing.' : s.heat === 'Straight' ? 'Says what the numbers say. A light joke now and then.' : 'Best friend roasts, then real help. It stops joking when you sound low.'}</T>
        </>
      ) : null}

      {page === 'sees' ? (
        <>
          <T size={15} lh={21} color="sub">Filled means it can look there. Notes, the vault, the private log and time capsules are always sealed, and phone numbers never leave this device.</T>
          {areaGroups().map((g) => {
            const on = g.areas.filter((a) => !s.hide.includes(a.key));
            return (
              <View key={g.name} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <T w={600}>{g.name}</T>
                  <Pressable onPress={() => { const next = on.length === 0; for (const a of g.areas) s.setArea(a.key, next); }} accessibilityRole="button" accessibilityLabel={`${on.length ? 'Hide' : 'Show'} everything in ${g.name}`} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
                    <T size={15} w={600} color="sub">{on.length ? 'Hide all' : 'Show all'}</T>
                  </Pressable>
                </View>
                <Chips options={g.areas.map((a) => a.name)} values={on.map((a) => a.name)} onToggle={(name) => { const a = g.areas.find((x) => x.name === name)!; s.setArea(a.key, s.hide.includes(a.key)); }} />
              </View>
            );
          })}
        </>
      ) : null}

      {page === 'facts' ? (
        s.facts.length ? (
          <Group rows={s.facts.map((f) => ({ key: f, title: f, trail: 'Forget', onPress: () => { s.forget(f); toast('Forgotten.', { action: { label: 'Undo', onPress: () => { s.remember(f); } } }); } }))} />
        ) : <T size={16} lh={23} color="sub">Nothing yet. Tell it “remember that I hate mornings” and it lands here.</T>
      ) : null}

      <Btn label="Done" onPress={close} />
    </Sheet>
  );
}
