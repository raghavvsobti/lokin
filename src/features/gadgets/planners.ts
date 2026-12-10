import { PING_MIN, fullDay } from '@/features/care/util';
import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { atMin, type Ms } from '@/lib/time';
import { gadgetTitle, type Gadget } from './store';

/** One ping per gadget whose warranty switch is on, at 9 am on its ping day. */
export function planGadgets(gadgets: readonly Gadget[], at: Ms): PingRequest[] {
  return live(gadgets).flatMap((g): PingRequest[] => {
    if (!g.warrantyRemind || !g.warrantyUntil || !g.remindDay || atMin(g.remindDay, PING_MIN) <= at) return [];
    return [{
      key: `gadget:${g.id}:warranty`, kind: 'gadget', ownerId: g.id,
      when: { type: 'once', at: atMin(g.remindDay, PING_MIN) },
      title: `${gadgetTitle(g)} warranty ends soon`, body: `Ends ${fullDay(g.warrantyUntil)}. Get anything fixed before then.`,
      to: 'GadgetItem', params: { id: g.id },
    }];
  });
}

registerPlanner('gadgets', ['gadgets'], (snap, at) => planGadgets((snap.gadgets as { items: Gadget[] } | undefined)?.items ?? [], at));
