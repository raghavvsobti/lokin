import { go } from '@/lib/routes';
import { MONTHS, daysUntil, dayMonth } from '@/features/stash/dates';
import { CheckList, tick } from '@/features/stash/parts';
import { nights, useLists, type Trip } from '@/features/lists/store';
import { Btn, Header, Note, Screen } from '@/ui';

/** Artboard: design/screens/Packing.dc.html */

/** '14 to 16 December, 2 nights' */
function tripDates(t: Trip) {
  const a = new Date(t.from);
  const b = new Date(t.to);
  const n = nights(t);
  const span = a.getMonth() === b.getMonth() ? `${a.getDate()} to ${b.getDate()} ${MONTHS[b.getMonth()]}` : `${dayMonth(t.from)} to ${dayMonth(t.to)}`;
  return `${span}, ${n} ${n === 1 ? 'night' : 'nights'}`;
}

export default function Packing() {
  const trips = useLists((s) => s.trips);
  const togglePack = useLists((s) => s.togglePack);
  const removePack = useLists((s) => s.removePack);
  const saveTemplate = useLists((s) => s.saveTemplate);
  // The next trip that has not ended, else the latest one.
  const trip = [...trips].sort((a, b) => (a.from < b.from ? -1 : 1)).find((t) => daysUntil(t.to) >= 0) ?? trips[trips.length - 1];

  if (!trip) {
    return (
      <Screen tab="stuff" header={<Header title="Packing" back={{ label: 'Stash', to: 'Things' }} />}>
        <Note>No trips yet.</Note>
      </Screen>
    );
  }

  return (
    <Screen tab="stuff" header={<Header title={trip.place} sub={tripDates(trip)} back={{ label: 'Stash', to: 'Things' }} />}>
      <CheckList
        rows={trip.items.map((i) => ({
          key: i.id, title: i.name, sub: i.sub, on: i.done,
          onPress: () => { tick(); togglePack(trip.id, i.id); },
          onLongPress: () => removePack(trip.id, i.id),
        }))}
      />
      <Btn label="Save as a template" kind="s" onPress={() => { saveTemplate(trip.id); tick(); go('Lists'); }} />
    </Screen>
  );
}
