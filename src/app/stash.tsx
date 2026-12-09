import { daysUntil } from '@/features/stash/dates';
import { useLists } from '@/features/lists/store';
import { expiryText, isSoon, useVault } from '@/features/vault/store';
import { useGadgets } from '@/features/gadgets/store';
import { useHome } from '@/features/home/store';
import { level, useSupplies } from '@/features/supplies/store';
import { pieces, useWardrobe } from '@/features/wardrobe/store';
import { Group, Icon, Screen, Section, T, TabHeader, type IconName, type RowSpec } from '@/ui';

/** Artboard: design/screens/Things.dc.html */

/** Trips this close show up under Handle this. */
const TRIP_SOON = 14;

const lead = (name: IconName) => <Icon name={name} size={22} />;
const strong = (s: string, ink?: boolean) => <T size={15} lh={20} w={600} color={ink ? 'ink' : 'sub'} style={{ textAlign: 'right' }}>{s}</T>;

export default function Things() {
  const docs = useVault((s) => s.docs);
  const trips = useLists((s) => s.trips);
  const shopCount = useLists((s) => s.shop.length);
  const gadgetCount = useGadgets((s) => s.items.length);
  const lowCount = useSupplies((s) => s.items.filter((i) => level(i).low).length);
  const adulting = useHome((s) => s.chores.length + s.warranties.length);
  const drip = useWardrobe((s) => pieces(s.items));

  const handle: RowSpec[] = [
    ...docs.filter((d) => isSoon(d) && d.type !== 'Ticket').map((d) => ({ key: d.id, lead: lead(d.car ? 'car' : 'doc'), title: d.name, trail: strong(expiryText(d)), to: d.car ? 'Home' : 'Vault' })),
    ...trips
      .filter((t) => { const n = daysUntil(t.from); return n >= 0 && n <= TRIP_SOON; })
      .map((t) => { const n = daysUntil(t.from); return { key: t.id, lead: lead('case'), title: `Pack for ${t.place}`, trail: strong(n === 0 ? 'Today' : n === 1 ? '1 day left' : `${n} days left`), to: 'Packing' }; }),
  ];

  const tripCount = trips.length;
  return (
    <Screen tab="stuff" header={<TabHeader title="Stash" />}>
      {handle.length ? <Section title="Handle this" /> : null}
      {handle.length ? <Group rows={handle} /> : null}
      <Section title="All" />
      <Group
        rows={[
          { lead: lead('laptop'), title: 'Tech flex', trail: String(gadgetCount), to: 'Gadgets' },
          { lead: <Icon d='<path d="M9 3h6v3H9zM7 9a2 2 0 012-2h6a2 2 0 012 2v10a2 2 0 01-2 2H9a2 2 0 01-2-2z"/>' size={22} />, title: 'Refill radar', sub: 'Groceries, perfume, pooja kit', trail: strong(`${lowCount} low`, true), to: 'Supplies' },
          { lead: lead('shirt'), title: 'The drip', trail: String(drip), to: 'Wardrobe' },
          { lead: lead('bag'), title: 'Shopping and wishlist', trail: String(shopCount), to: 'Lists' },
          { lead: lead('case'), title: 'Packing', trail: tripCount === 1 ? '1 trip' : `${tripCount} trips`, to: 'Packing' },
          { lead: lead('house'), title: 'Adulting', trail: String(adulting), to: 'Home' },
          { lead: lead('lock'), title: 'The vault', trail: String(docs.length), to: 'Vault' },
        ]}
      />
    </Screen>
  );
}
