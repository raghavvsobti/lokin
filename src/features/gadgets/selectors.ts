import { defineStat, registerStats } from '@/lib/stats';
import { live } from '@/lib/record';
import { dayKey, diffDays, type Day } from '@/lib/time';
import { BILL_WINDOW, WARRANTY_AFTER } from './logic';
import { gadgetTitle, type Gadget } from './store';

/** One warranty, from a gadget or a stored warranty. `inDays` is negative once it has ended. */
export type WarrantyItem = { gadgetId?: string; warrantyId?: string; name: string; until: Day; inDays: number };

declare module '@/lib/stats' {
  interface StatMap {
    'gadgets.count': { arg: void; value: number };
    'gadgets.missingBill': { arg: number; value: { gadgetId: string; name: string }[] };
    'gadgets.warrantiesEnding': { arg: number; value: WarrantyItem[] };
    'gadgets.names': { arg: void; value: { gadgetId: string; name: string }[] };
  }
}

type Data = { items: Gadget[] };

registerStats([
  defineStat({
    id: 'gadgets.names',
    needs: ['gadgets'],
    daily: false,
    fn: (s) => live(((s.gadgets as Data | undefined)?.items ?? [])).map((g) => ({ gadgetId: g.id, name: gadgetTitle(g) })),
  }),
  defineStat({
    id: 'gadgets.count',
    needs: ['gadgets'],
    daily: false,
    fn: (s) => live(((s.gadgets as Data | undefined)?.items ?? [])).length,
  }),
  defineStat({
    id: 'gadgets.missingBill',
    needs: ['gadgets'],
    fn: (s, at, days) => {
      const today = dayKey(at);
      const window = days > 0 ? days : BILL_WINDOW;
      return live(((s.gadgets as Data | undefined)?.items ?? []))
        .filter((g) => !g.bill && !g.billDismissed && diffDays(g.boughtOn, today) >= 0 && diffDays(g.boughtOn, today) <= window)
        .map((g) => ({ gadgetId: g.id, name: gadgetTitle(g) }));
    },
  }),
  defineStat({
    id: 'gadgets.warrantiesEnding',
    needs: ['gadgets'],
    fn: (s, at, days) => {
      const today = dayKey(at);
      return live(((s.gadgets as Data | undefined)?.items ?? []))
        .filter((g) => g.warrantyUntil)
        .map((g) => ({ gadgetId: g.id, name: gadgetTitle(g), until: g.warrantyUntil as Day, inDays: diffDays(today, g.warrantyUntil as Day) }))
        .filter((w) => w.inDays <= days && w.inDays >= -Math.max(WARRANTY_AFTER, 90))
        .sort((a, b) => a.inDays - b.inDays);
    },
  }),
]);
