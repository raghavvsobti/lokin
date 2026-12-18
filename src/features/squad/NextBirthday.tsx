import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { plural } from '@/lib/format';
import { go } from '@/lib/routes';
import { Card, IconBtn, T } from '@/ui';

import { daysUntil, firstName, fmtDM, turnsLabel } from './logic';
import { Face } from './parts';
import type { Birthday, Person } from './store';

type Bday = Person & { birthday: Birthday };

/** Everyone with a birthday, soonest first. Same day: by name. */
export function upcomingBirthdays(people: readonly Person[], today: string): { p: Bday; n: number }[] {
  return people
    .filter((p): p is Bday => !!p.birthday && p.deletedAt === null)
    .map((p) => ({ p, n: daysUntil(p.birthday, today) }))
    .sort((a, b) => a.n - b.n || a.p.name.localeCompare(b.p.name));
}

/**
 * One upcoming birthday at a time. Next steps to the one after, and wraps back to the soonest.
 * `skip` leaves out people already shown in a birthday card above.
 */
export function NextBirthday({ people, today, skip = [] }: { people: readonly Person[]; today: string; skip?: string[] }) {
  const list = upcomingBirthdays(people, today).filter((x) => !skip.includes(x.p.id));
  const [i, setI] = useState(0);
  if (!list.length) return null;
  const at = i % list.length;
  const { p, n } = list[at]!;
  const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${plural(n, 'day')}`;
  const turns = turnsLabel(p.birthday, today);
  const sub = [fmtDM(p.birthday), turns].filter(Boolean).join(', ');
  return (
    <Card padH={16} padV={12}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={15} lh={20} w={600} style={{ flex: 1 }}>{at === 0 ? 'Next birthday' : `Birthday ${at + 1} of ${list.length}`}</T>
        {list.length > 1 ? (
          <>
            {at > 0 ? <IconBtn icon="back" label="Previous birthday" onPress={() => setI(at - 1)} /> : null}
            <IconBtn icon="go" label={`Next birthday after ${firstName(p.name)}`} onPress={() => setI(at + 1)} />
          </>
        ) : null}
      </View>
      <Pressable onPress={() => go('Person', { id: p.id })} accessibilityRole="link" accessibilityLabel={`${p.name}, ${sub}, ${when}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 4 }}>
        <Face p={p} size={44} font={17} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T size={17} lh={22} w={600}>{p.name}</T>
          <T size={14} lh={19} color="sub">{sub}</T>
        </View>
        <T size={14} lh={19} w={600} color="sub">{when}</T>
      </Pressable>
    </Card>
  );
}
