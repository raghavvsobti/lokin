import { useMemo, useState } from 'react';

import { go } from '@/lib/routes';
import { ConfirmSheet, Field, Group, Icon, Section, Sheet, T, toast } from '@/ui';

import { mergeIn, twinsOf } from './merge';
import { firstName } from './logic';
import { Face } from './parts';
import { livePeople, useSquad, type Person } from './store';

/** The list stops here until you type a name, so a squad of hundreds still opens at once. */
const SHOW = 30;

/**
 * Merge or delete, at the bottom of a person's page. `start` opens one straight away (from the quick
 * sheet). `onMerged` moves what other parts of the app keep about the one who leaves, and returns its undo.
 */
export function ManagePerson({ p, start, onMerged }: { p: Person; start?: 'merge' | 'delete'; onMerged: (from: string, to: string) => () => void }) {
  const people = useSquad((s) => s.people);
  const [open, setOpen] = useState<'merge' | 'delete' | null>(start ?? null);
  const [other, setOther] = useState<Person | null>(null);
  const [q, setQ] = useState('');
  const twins = useMemo(() => twinsOf(p, livePeople({ people })), [p, people]);
  const rest = useMemo(() => {
    const ids = new Set(twins.map((x) => x.id));
    const t = q.trim().toLowerCase();
    return livePeople({ people }).filter((x) => x.id !== p.id && (t ? x.name.toLowerCase().includes(t) : !ids.has(x.id))).sort((a, b) => a.name.localeCompare(b.name));
  }, [people, p.id, q, twins]);
  const first = firstName(p.name);
  const row = (x: Person) => ({ key: x.id, lead: <Face p={x} size={36} />, title: x.name, sub: [x.rel, x.phone].filter(Boolean).join(', '), onPress: () => { setOpen(null); setOther(x); } });

  const merge = () => {
    if (!other) return;
    const from = other;
    setOther(null);
    const undoSquad = mergeIn(p.id, from.id);
    const undoRest = onMerged(from.id, p.id);
    toast(`${from.name} is now part of ${p.name}.`, { ms: 8000, action: { label: 'Undo', onPress: () => { undoSquad(); undoRest(); } } });
  };
  const remove = () => {
    setOpen(null);
    useSquad.getState().deletePerson(p.id);
    go('People');
    toast(`${first} deleted.`, { ms: 6000, action: { label: 'Undo', onPress: () => useSquad.getState().restorePerson(p.id) } });
  };

  return (
    <>
      <Section title="Manage" />
      <Group rows={[
        { key: 'merge', lead: <Icon name="people" size={22} />, title: 'Merge with someone', sub: twins.length ? `${twins[0]!.name} looks like the same person` : 'When one person is here twice', onPress: () => { setQ(''); setOpen('merge'); } },
        { key: 'delete', lead: <Icon name="bin" size={22} />, title: `Delete ${first}`, sub: 'Their call history goes too', onPress: () => setOpen('delete') },
      ]} />
      <Sheet open={open === 'merge'} onClose={() => setOpen(null)} title={`Who is also ${first}?`}>
        <T size={15} lh={20} color="sub">{`Pick the double. ${first} stays and gets their numbers, calls and memories.`}</T>
        <Field value={q} onChangeText={setQ} placeholder="Find someone" accessibilityLabel="Find someone to merge" autoCorrect={false} />
        {!q.trim() && twins.length ? <><T size={14} lh={19} w={700}>Probably these</T><Group rows={twins.map(row)} /></> : null}
        {rest.length ? <Group rows={rest.slice(0, SHOW).map(row)} /> : q.trim() || !twins.length ? <T color="sub">Nobody else to merge.</T> : null}
        {rest.length > SHOW ? <T size={14} lh={19} color="sub" center>{`${rest.length - SHOW} more. Type a name to find them.`}</T> : null}
      </Sheet>
      <ConfirmSheet open={!!other} title={other ? `Merge ${other.name} into ${p.name}?` : ''}
        body={`${first}'s own details stay. Numbers, calls, talking points and memories come over, and blanks get filled. The double leaves your squad.`}
        confirmLabel="Merge" onConfirm={merge} onCancel={() => setOther(null)} />
      <ConfirmSheet open={open === 'delete'} title={`Delete ${p.name}?`} body="Their call history goes too." confirmLabel="Delete" danger onConfirm={remove} onCancel={() => setOpen(null)} />
    </>
  );
}
