import { useState, type ReactNode } from 'react';

import { Btn, Sheet, T } from '@/ui';

import { numbersOf } from './links';
import { firstName } from './logic';
import type { Person } from './store';

/**
 * Which number to use. With one number the action runs at once. With more, a sheet asks first,
 * the main number on top. Put `sheet` somewhere in the screen and call `withNumber`.
 */
export function useNumberPick(): { withNumber: (p: Pick<Person, 'name' | 'phone' | 'phones'>, run: (phone: string) => void) => void; sheet: ReactNode } {
  const [ask, setAsk] = useState<{ name: string; numbers: string[]; run: (phone: string) => void } | null>(null);
  const withNumber: ReturnType<typeof useNumberPick>['withNumber'] = (p, run) => {
    const numbers = numbersOf(p);
    if (numbers.length > 1) setAsk({ name: firstName(p.name), numbers, run });
    else if (numbers[0]) run(numbers[0]);
  };
  const sheet = (
    <Sheet open={ask !== null} onClose={() => setAsk(null)} title={ask ? `Which number for ${ask.name}?` : ''}>
      {ask?.numbers.map((n, i) => <Btn key={n} label={n} kind={i ? 's' : 'p'} onPress={() => { const { run } = ask; setAsk(null); run(n); }} />)}
      <T size={13} lh={18} color="sub" center>The first is the main number. Change it in Edit.</T>
    </Sheet>
  );
  return { withNumber, sheet };
}
