import '@/features/gadgets/store';
import '@/features/home/store';
import '@/features/supplies/store';
import '@/features/gadgets/selectors';
import '@/features/home/selectors';
import '@/features/lists/selectors';
import '@/features/supplies/selectors';
import '@/features/vault/selectors';
import '@/features/wardrobe/selectors';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { go } from '@/lib/routes';
import { plural } from '@/lib/format';
import { isOn } from '@/features/discover/catalog';
import { useDiscover } from '@/features/discover/store';
import { useStat } from '@/lib/stats';
import { useDayKey } from '@/lib/time';
import { live } from '@/lib/record';
import { Rise } from '@/features/fx/motion';
import { SwipeRow } from '@/features/stash/parts';
import { StickerGrid, type Sticker } from '@/features/stash/Sticker';
import { DOC_KIND, expiryText, isExpired, isSoon } from '@/features/vault/logic';
import type { DocType } from '@/features/vault/types';
import { useVaultDocs } from '@/features/vault/docs';
import { useVault } from '@/features/vault/store';
import { HERO, useTheme } from '@/theme';
import { Bento, Cell, useBp } from '@/features/bento/Grid';
import { StatTile } from '@/features/bento/Tile';
import { Btn, Card, Icon, Note, Screen, Section, T, TabHeader, type IconName } from '@/ui';
import { rowMain, rowTrail, rowWrap } from '@/features/fx/rowfit';

/** Artboard: design/screens/Things.dc.html */

/** Trips this close show up under Handle this. */
const TRIP_SOON = 14;

type Line = { key: string; icon: ReactNode; title: string; sub?: string; trail: string; spoken?: string; to: string; params?: Record<string, string>; onDismiss?: () => void };

const lead = (name: IconName) => <Icon name={name} size={22} />;

function Lines({ lines }: { lines: Line[] }) {
  const { c } = useTheme();
  return (
    <Card padH={16} padV={2} style={{ overflow: 'hidden' }}>
      {lines.map((l, i) => (
        <SwipeRow key={l.key} onDelete={l.onDismiss} label={l.title} actionLabel="Dismiss">
          <Pressable onPress={() => go(l.to, l.params)} accessibilityRole="button" accessibilityLabel={`${l.title}, ${l.spoken ?? l.trail}`}
            style={({ pressed }) => ({ ...rowWrap, minHeight: 50, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.line, opacity: pressed ? 0.6 : 1 })}>
            {l.icon}
            <View style={rowMain}>
              <T lh={22}>{l.title}</T>
              {l.sub ? <T size={14} lh={19} color="sub">{l.sub}</T> : null}
            </View>
            <View style={rowTrail}>
              <T size={15} lh={20} w={600} color="sub" style={{ flexShrink: 1, textAlign: 'right' }}>{l.trail}</T>
              <Icon name="go" size={18} color="sub" />
            </View>
          </Pressable>
        </SwipeRow>
      ))}
    </Card>
  );
}

const dayText = (n: number) => (n === 0 ? 'Today' : n === 1 ? '1 day left' : `${n} days left`);

export default function Things() {
  const today = useDayKey();
  const index = useVault((s) => s.docs);
  const showNames = useVault((s) => s.settings.showNamesInAlerts);
  const unlocked = useVaultDocs((s) => s.docs);
  const dismiss = useVault((s) => s.dismiss);
  const off = useDiscover((s) => s.off);

  const gadgets = useStat('gadgets.count');
  const low = useStat('supplies.low');
  const chores = useStat('home.choresDue', 7);
  const pieces = useStat('wardrobe.pieces');
  const inWash = useStat('wardrobe.inWash');
  const toBuy = useStat('lists.toBuy');
  const trips = useStat('trips.upcoming');
  const warranties = useStat('gadgets.warrantiesEnding', 30);
  const docs = useStat('vault.docs');

  const q = (v: number | null | undefined, text: (n: number) => string) => (v === null || v === undefined ? '--' : text(v));
  const bad = [pieces === null ? 'drip' : '', toBuy === null ? 'lists' : '', docs === null ? 'vault' : ''].filter(Boolean);

  const nameOf = (id: string, type: DocType, fallback?: string) => unlocked.find((d) => d.id === id)?.name ?? fallback ?? DOC_KIND[type];
  const watched = live(index).filter((d) => d.type !== 'Ticket' && d.expires && d.dismissedAt === null);
  const docLine = (d: (typeof watched)[number]): Line => ({
    key: d.id, icon: lead(d.car ? 'car' : 'doc'), title: nameOf(d.id, d.type, showNames ? d.name : undefined), trail: expiryText(d, today),
    to: d.car ? 'Home' : 'Vault', ...(d.car ? {} : { params: { doc: d.id } }), onDismiss: isExpired(d, today) ? () => dismiss(d.id) : undefined,
  });
  const handleAll: Line[] = [
    ...watched.filter((d) => isExpired(d, today)).map(docLine),
    ...watched.filter((d) => isSoon(d, today)).map(docLine),
    ...(warranties ?? [])
      .filter((w) => w.gadgetId && w.inDays >= 0)
      .map((w) => ({ key: `warranty:${w.gadgetId}`, icon: lead('laptop'), title: `${w.name} warranty`, sub: 'Get anything fixed before it ends', trail: dayText(w.inDays), to: 'GadgetItem', params: { id: w.gadgetId as string } })),
    ...(trips ?? [])
      .filter((t) => t.inDays <= TRIP_SOON && t.unpacked > 0)
      .map((t) => ({ key: t.id, icon: lead('case'), title: `Pack for ${t.place}`, trail: dayText(t.inDays), to: 'Packing' })),
  ];
  // An alert for a place that is switched off stays quiet. A warranty opens its gadget, so it follows Gadgets.
  const handle = handleAll.filter((l) => isOn(off, l.to === 'GadgetItem' ? 'Gadgets' : l.to));

  const tripN = trips?.length ?? 0;
  const lowN = low?.length ?? 0;
  const dripTrail = q(pieces, String);
  const every: Sticker[] = [
    { key: 'tech', icon: 'laptop', title: 'Tech flex', trail: q(gadgets, String), to: 'Gadgets', bg: HERO.sky },
    { key: 'refill', icon: <Icon d='<path d="M9 3h6v3H9zM7 9a2 2 0 012-2h6a2 2 0 012 2v10a2 2 0 01-2 2H9a2 2 0 01-2-2z"/>' size={24} color="#17140f" />, title: 'Refill radar', sub: 'Groceries, perfume, pooja kit', trail: low ? (lowN ? `${lowN} low` : 'All stocked') : '--', to: 'Supplies', bg: HERO.mint },
    { key: 'drip', icon: 'shirt', title: 'The drip', sub: inWash ? `${inWash} in the wash` : undefined, trail: dripTrail, spoken: pieces === null ? '--' : plural(pieces, 'piece'), to: 'Wardrobe', bg: HERO.rose },
    { key: 'lists', icon: 'bag', title: 'Shopping and wishlist', trail: q(toBuy, (n) => `${n} to buy`), to: 'Lists', bg: HERO.butter },
    { key: 'pack', icon: 'case', title: 'Packing', trail: trips ? (tripN ? plural(tripN, 'trip') : 'No trips') : '--', to: 'Packing', bg: HERO.sand },
    { key: 'home', icon: 'house', title: 'Adulting', trail: chores ? (chores.length ? `${chores.length} due` : 'All clear') : '--', to: 'Home', bg: HERO.pop },
    { key: 'vault', icon: 'lock', title: 'The vault', sub: 'Your boring but important stuff', trail: q(docs, (n) => plural(n, 'doc')), to: 'Vault', bg: 'ink' },
  ];
  const all = every.filter((t) => isOn(off, t.to));

  const bp = useBp();
  const glance = [
    ...(pieces ? [{ n: String(pieces), of: pieces === 1 ? 'piece in the drip' : 'pieces in the drip' }] : []),
    ...(toBuy ? [{ n: String(toBuy), of: 'to buy' }] : []),
    ...(docs ? [{ n: String(docs), of: docs === 1 ? 'doc in the vault' : 'docs in the vault' }] : []),
  ];

  const nothing = !(pieces ?? 0) && !(toBuy ?? 0) && !(docs ?? 0) && !tripN;
  const emptyCard = nothing && !bad.length && (isOn(off, 'Wardrobe') || isOn(off, 'Vault')) ? (
    <Card>
      <T w={600} lh={22}>Empty drawer.</T>
      <T size={14} lh={19} color="sub" style={{ marginTop: 2, marginBottom: 12 }}>Start with one thing you own or one paper you would hate to lose.</T>
      <View style={{ gap: 8 }}>
        {isOn(off, 'Wardrobe') ? <Btn label="Add a piece to the drip" to="ClothAdd" /> : null}
        {isOn(off, 'Vault') ? <Btn label="Add a document" kind="s" to="DocAdd" /> : null}
      </View>
    </Card>
  ) : null;
  if (bp !== 'phone') {
    return (
      <Screen tab="stuff" header={<TabHeader title="Stash" />}>
        <Bento>
          {handle.length ? <Cell span={glance.length ? 2 : 3}><View style={{ gap: 12 }}><Section title="Handle this" /><Rise index={0}><Lines lines={handle} /></Rise></View></Cell> : null}
          {handle.length && glance.length ? <Cell span={1}><StatTile label="At a glance" bg={HERO.sky} stats={glance} row={bp !== 'wide'} /></Cell> : null}
          {all.length ? <Cell span={3}><View style={{ gap: 12 }}><Section title="The drawer" /><StickerGrid items={all} /></View></Cell> : null}
          {bad.length ? <Cell span={3}><Note>{`Could not read your ${bad[0]}. Pull down to retry.`}</Note></Cell> : null}
          {emptyCard ? <Cell span={3}>{emptyCard}</Cell> : null}
        </Bento>
      </Screen>
    );
  }
  return (
    <Screen tab="stuff" header={<TabHeader title="Stash" />}>
      {handle.length ? <Section title="Handle this" /> : null}
      {handle.length ? <Rise index={0}><Lines lines={handle} /></Rise> : null}
      {all.length ? <Section title="The drawer" /> : null}
      {all.length ? <StickerGrid items={all} /> : null}
      {bad.length ? <Note>{`Could not read your ${bad[0]}. Pull down to retry.`}</Note> : null}
      {nothing && !bad.length && (isOn(off, 'Wardrobe') || isOn(off, 'Vault')) ? (
        <Card>
          <T w={600} lh={22}>Empty drawer.</T>
          <T size={14} lh={19} color="sub" style={{ marginTop: 2, marginBottom: 12 }}>Start with one thing you own or one paper you would hate to lose.</T>
          <View style={{ gap: 8 }}>
            {isOn(off, 'Wardrobe') ? <Btn label="Add a piece to the drip" to="ClothAdd" /> : null}
            {isOn(off, 'Vault') ? <Btn label="Add a document" kind="s" to="DocAdd" /> : null}
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}
