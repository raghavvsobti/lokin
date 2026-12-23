import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { FROM_ABOVE, MarkGlyph, RUNNER } from '@/features/habits/glyphs';
import { MARKS, TRAVELERS, useGrindLook, type DoneMark, type RoadKind, type Traveler } from '@/features/habits/look';
import { SKY_LOOKS } from '@/features/habits/road-art';
import { count } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { useStat } from '@/lib/stats';
import { HERO, useTheme } from '@/theme';
import { Art, BrandMark, Btn, Icon, Note, Press, Sheet, T, toast } from '@/ui';

import { buy, whyNot } from './actions';
import { boughtLine, confirmLine, isOpen, itemOf, type Slot } from './items';
import { ShopArt } from './ShopArt';
import { useRoadLook } from './worn';

const RIDE: Record<Traveler, string> = { car: 'Car', flick: 'Flick', runner: 'Runner', bike: 'Bike', auto: 'Auto', rocket: 'Rocket' };
const MARK: Record<DoneMark, string> = { flame: 'Flame', check: 'Check', star: 'Star', heart: 'Heart' };
const SKY: Record<string, string> = { aurora: 'Aurora', rain: 'Rain', city: 'City' };

/** Small pictures of the three roads, 60 by 72. */
const DAY = '<rect width="60" height="72" fill="#8ecbff"/><rect y="40" width="60" height="16" fill="#ff8a5c"/><rect y="56" width="60" height="16" fill="#3a3566"/>';
const KINDS: readonly { id: RoadKind; label: string; art: string }[] = [
  { id: 'full', label: 'Full road', art: `${DAY}<path d="M30-4C30 6 12 4 12 14S48 26 48 38 12 48 12 60 30 70 30 78" fill="none" stroke="#fbf8f1" stroke-width="10"/><path d="M30-4C30 6 12 4 12 14S48 26 48 38" fill="none" stroke="#ffd447" stroke-width="7"/><path d="M48 38C48 50 12 48 12 60S30 70 30 78" fill="none" stroke="#2e2c36" stroke-width="7"/>` },
  { id: 'side', label: 'Side road', art: `<rect width="60" height="72" fill="#efe6d8"/><rect x="4" y="4" width="16" height="64" rx="8" fill="#8ecbff"/><path d="M12 4c0 10-4 10-4 20s8 12 8 22-4 12-4 22" fill="none" stroke="#ffd447" stroke-width="5"/><rect x="25" y="6" width="31" height="17" rx="5" fill="#fbf8f1"/><rect x="25" y="27" width="31" height="17" rx="5" fill="#fbf8f1"/><rect x="25" y="48" width="31" height="17" rx="5" fill="#fbf8f1"/>` },
  { id: 'bands', label: 'Sky bands', art: `<rect width="60" height="16" fill="#ffe0a8"/><rect y="16" width="60" height="24" fill="#8ecbff"/><rect y="40" width="60" height="16" fill="#ff8a5c"/><rect y="56" width="60" height="16" fill="#3a3566"/><g fill="#fbf8f1" stroke="#17140f" stroke-width="1.5"><circle cx="49" cy="8" r="4"/><circle cx="49" cy="28" r="6"/><circle cx="49" cy="48" r="4"/><circle cx="49" cy="64" r="4"/></g>` },
];

/** One thing to pick: its picture, its name, and its price while it is not bought. */
function Tile({ label, on, cost, half, onPress, children }: { label: string; on: boolean; cost?: number; /** Two to a row, for a set of four. */ half?: boolean; onPress: () => void; children: ReactNode }) {
  const { c } = useTheme();
  const locked = cost !== undefined;
  return (
    <Press onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={locked ? `${label}, locked` : label} accessibilityHint={locked ? `Locked. Costs ${cost} Spark.` : undefined} to={0.95}
      style={{ flexGrow: 1, flexBasis: half ? 136 : 92, maxWidth: half ? undefined : 140, minHeight: 112, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 6,
        backgroundColor: c.card, borderWidth: on ? 3 : 1.5, borderColor: on ? c.ink : c.line, borderStyle: locked ? 'dashed' : 'solid' }}>
      {children}
      <T size={14} lh={19} w={on ? 700 : 600} center>{label}</T>
      {locked ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
          <Icon name="lock" size={13} color="sub" />
          <T size={13} lh={17} w={600} color="sub">{`${count(cost)} Spark`}</T>
        </View>
      ) : null}
    </Press>
  );
}

const Row = ({ title, after, children }: { title: string; after?: ReactNode; children: ReactNode }) => (
  <View style={{ gap: 8 }}>
    <T w={700}>{title}</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>
    {after}
  </View>
);

const Disc = ({ bg, children }: { bg: string; children: ReactNode }) => (
  <View style={{ width: 52, height: 52, borderRadius: 17, backgroundColor: bg, borderWidth: 2, borderColor: '#17140f', alignItems: 'center', justifyContent: 'center' }}>{children}</View>
);

const FREE_BG: Record<string, string> = { car: HERO.butter, flick: HERO.sky, runner: HERO.mint, flame: HERO.sand, check: HERO.mint };

/**
 * How the road looks: which road, who travels, what a finished stop shows and the sky behind. Things
 * that cost Spark show their price, and are bought right here: the sheet asks, takes the Spark and puts it on.
 */
export function RoadStyle({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { c, pro } = useTheme();
  const { traveler, mark, road, owned } = useRoadLook();
  const sky = useGrindLook((s) => s.sky ?? null);
  const have = useStat('spark.summary')?.balance ?? 0;
  const [asked, setAsked] = useState<string | null>(null);
  const item = asked ? itemOf(asked) : undefined;
  const no = asked ? whyNot(asked) : null;
  const close = () => { setAsked(null); onClose(); };

  const wear = (id: string) => {
    const it = itemOf(id);
    const look = useGrindLook.getState();
    if (it?.slot === 'traveler') look.setTraveler(id as Traveler);
    else if (it?.slot === 'mark') look.setMark(id as DoneMark);
    else if (it?.slot === 'sky') look.wear('sky', id);
  };
  const take = () => {
    if (!item) return;
    const r = buy(item.id);
    setAsked(null);
    if (r.ok) { haptic.success(); wear(item.id); toast(boughtLine(item)); } else toast(r.reason);
  };
  const price = (id: string): number | undefined => (isOpen(owned, id) ? undefined : itemOf(id)?.cost);
  const skyPrice = (id: string): number | undefined => (owned.includes(id) ? undefined : itemOf(id)?.cost);
  const pick = (id: string, cost: number | undefined, set: () => void) => () => { if (cost !== undefined) setAsked(id); else { setAsked(null); haptic.select(); set(); } };

  // The price question opens under the row it was asked from, so it is always on screen.
  const askBox = item ? (
    <View accessibilityLiveRegion="polite" style={{ gap: 12, padding: 14, borderRadius: 22, backgroundColor: c.fill }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ShopArt id={item.id} size={48} />
        <View style={{ flex: 1 }}>
          <T w={700}>{no ? `${item.name} costs ${count(item.cost)} Spark.` : confirmLine(item)}</T>
          <T size={14} lh={19} color="sub">{no ?? item.line}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Btn kind="s" label="Not now" onPress={() => setAsked(null)} /></View>
        <View style={{ flex: 1 }}>{no ? <Btn label="Earn Spark" onPress={() => { close(); go('Spark'); }} /> : <Btn label="Buy" onPress={take} />}</View>
      </View>
    </View>
  ) : null;
  const askIn = (slot: Slot) => (item?.slot === slot ? askBox : null);

  const look = useGrindLook.getState();
  return (
    <Sheet open={open} onClose={close} title="Road style">
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View accessible accessibilityLabel={`${count(have)} Spark to spend`} style={{ flex: 1 }}>
            <T size={22} lh={26} w={800} title>{`${count(have)} Spark`}</T>
            <T size={14} lh={18} color="sub">to spend</T>
          </View>
          <Btn kind="s" label="Spark shop" onPress={() => { close(); go('SparkShop'); }} />
        </View>
        {pro ? <Note>Professional themes show the day as a plain timeline. Pick another theme to see the road.</Note> : null}
        <Row title="The road">
          {KINDS.map((k) => (
            <Tile key={k.id} label={k.label} on={road === k.id} onPress={pick(k.id, undefined, () => look.setRoad(k.id))}>
              <View style={{ borderRadius: 12, overflow: 'hidden' }}><Art xml={k.art} w={60} h={72} viewBox="0 0 60 72" /></View>
            </Tile>
          ))}
        </Row>
        <Row title="Who travels" after={askIn('traveler')}>
          {TRAVELERS.map((t) => (
            <Tile key={t} label={RIDE[t]} on={traveler === t} cost={price(t)} onPress={pick(t, price(t), () => look.setTraveler(t))}>
              {itemOf(t) ? <ShopArt id={t} size={52} /> : (
                <Disc bg={FREE_BG[t] ?? HERO.sand}>
                  {t === 'flick' ? <BrandMark size={38} /> : t === 'runner' ? <Art xml={RUNNER} w={26} h={30} viewBox="0 0 60 70" /> : <Art xml={FROM_ABOVE[t] ?? ''} w={24} h={36} viewBox="0 0 40 60" />}
                </Disc>
              )}
            </Tile>
          ))}
        </Row>
        <Row title="A finished stop shows" after={askIn('mark')}>
          {MARKS.map((m) => (
            <Tile key={m} half label={MARK[m]} on={mark === m} cost={price(m)} onPress={pick(m, price(m), () => look.setMark(m))}>
              {itemOf(m) ? <ShopArt id={m} size={52} /> : <Disc bg={FREE_BG[m] ?? HERO.sand}><MarkGlyph mark={m} size={30} /></Disc>}
            </Tile>
          ))}
        </Row>
        <Row title="The sky" after={askIn('sky')}>
          <Tile half label="Plain" on={sky === null} onPress={pick('plain', undefined, () => look.wear('sky', null))}>
            <Disc bg={HERO.sky}><Icon name="today" size={28} color="#17140f" /></Disc>
          </Tile>
          {SKY_LOOKS.map((k) => {
            const id = `sky:${k}`;
            return <Tile key={id} half label={SKY[k]!} on={sky === id} cost={skyPrice(id)} onPress={pick(id, skyPrice(id), () => look.wear('sky', id))}><ShopArt id={id} size={52} /></Tile>;
          })}
        </Row>
        <Btn label="Done" onPress={close} />
      </View>
    </Sheet>
  );
}
