import '@/features/squad/selectors';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { openBotim } from '@/features/squad/apps';
import { callWays, instaUrl, type CallWay } from '@/features/squad/links';
import { daysSinceCall, firstName, fmtDM, heroSub, lastSpokeLabel, midnightLine, openWhatsApp, turnsLabel, wishOf, wishYear } from '@/features/squad/logic';
import { Springy } from '@/features/squad/motion';
import { RingFace, NotFound } from '@/features/squad/parts';
import { spokeFrac } from '@/features/squad/vibe';
import { usePerson, useSquad, type CallLog } from '@/features/squad/store';
import { formatDay, relDay } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { addDays, atMin, dayKey, now as clockNow, useDayKey } from '@/lib/time';
import { HERO, useTheme } from '@/theme';
import { Btn, ConfirmSheet, DateField, Group, Header, Hero, Icon, NavBtn, Screen, Section, Sheet, T, toast, type IconName } from '@/ui';

/** Artboard: design/screens/Person.dc.html */

const ic = (n: IconName) => <Icon name={n} size={22} />;
const SOURCE: Record<CallLog['source'], string> = { manual: 'Logged by you', quickadd: 'From Quick add', mutual: 'You both said so', import: 'Imported' };
export const RECENT = 5;

export default function Person() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const p = usePerson(id);
  const allCalls = useSquad((s) => s.calls);
  const today = useDayKey();
  const [sheet, setSheet] = useState<'call' | 'ways' | 'when' | null>(null);
  const [pickDay, setPickDay] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [drop, setDrop] = useState<CallLog | null>(null);

  if (!p) return <NotFound body="This person isn't here." back={{ label: 'Squad', to: 'People' }} />;

  const calls = allCalls.filter((c) => c.personId === p.id && c.deletedAt === null).sort((a, b) => b.at - a.at);
  const edit = (open?: string) => go('PersonAdd', open ? { id: p.id, open } : { id: p.id });

  /** Log a call on `day` (today means now; an earlier day means noon of that day, never in the future). */
  const logOn = (day: string) => {
    setSheet(null);
    const at = day >= dayKey() ? clockNow() : Math.min(atMin(day, 12 * 60), clockNow());
    const logId = useSquad.getState().logCall(p.id, at);
    haptic.success();
    toast('Logged.', { ms: 6000, action: { label: 'Undo', onPress: () => useSquad.getState().removeCall(logId) } });
  };

  const ways = callWays(p.phone);
  const reach = async (w: CallWay) => {
    setSheet(null);
    if (w.key === 'botim') {
      const r = await openBotim(p.phone ?? '');
      toast(r === 'opened' ? 'Number copied. Paste it in Botim.' : 'Botim is not on this phone.');
    } else if (w.key === 'whatsapp') await openWhatsApp('', p.phone);
    else if (w.url) await Linking.openURL(w.url);
  };

  const callDay = (at: number) => relDay(dayKey(at), today);
  const add = (v: string | undefined, open: string) => (v ? { trail: v } : { trail: 'Add', onPress: () => edit(open) });
  const spoke = lastSpokeLabel(daysSinceCall(allCalls, p.id, today));
  const sub = heroSub(p, allCalls, today);
  const turns = p.birthday ? turnsLabel(p.birthday, today) : null;
  const bdaySub = p.birthday ? [midnightLine(p), turns].filter(Boolean).join(', ') : undefined;
  const shown = all ? calls : calls.slice(0, RECENT);

  return (
    <Screen tab="people" header={<Header title={p.name} sub={p.note ?? p.rel} back={{ label: 'Squad', to: 'People' }} right={<NavBtn label="Edit" onPress={() => edit()} />} />}>
      <Hero bg={HERO.rose}>
        <View accessible accessibilityLabel={`${p.name}. ${spoke}. ${sub}.`} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          <RingFace p={p} size={72} frac={spokeFrac(daysSinceCall(allCalls, p.id, today), p.everyDays)} font={26} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <T size={20} lh={25} w={600}>{spoke}</T>
            <T size={15} lh={20} color="sub">{sub}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
          <Btn label="Call" onPress={() => setSheet(ways.length ? 'ways' : 'call')} style={{ flex: 1 }} />
          <Springy onPress={() => logOn(dayKey())} onLongPress={() => setSheet('when')} accessibilityRole="button" accessibilityLabel="We spoke" accessibilityHint="Long press to pick the day"
            style={{ flex: 1, minHeight: 48, borderRadius: 24, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 }}>
            <T w={600} lh={20} color={c.ink} center>We spoke</T>
          </Springy>
        </View>
      </Hero>
      {ways.length || p.insta ? (
        <Group rows={[
          ...(ways.length ? [{ lead: ic('call'), title: 'WhatsApp', sub: 'Open your chat', onPress: () => void openWhatsApp('', p.phone) }] : []),
          ...(p.insta ? [{ lead: ic('heart'), title: 'Instagram', sub: `@${p.insta}`, onPress: () => void Linking.openURL(instaUrl(p.insta!)) }] : []),
        ]} />
      ) : null}
      <Group rows={[
        { lead: ic('cal'), title: 'Birthday', sub: bdaySub ?? 'Their midnight, their city', ...add(p.birthday && fmtDM(p.birthday), 'birthday') },
        ...(p.birthday ? [{ lead: ic('heart'), title: 'Send a birthday wish', sub: wishOf(p), onPress: () => { const b = p.birthday!; void openWhatsApp(wishOf(p), p.phone).then(() => useSquad.getState().markWished(p.id, wishYear(b, today))); } }] : []),
        { lead: ic('heart'), title: 'Anniversary', ...add(p.anniversary && fmtDM(p.anniversary), 'anniversary') },
        { lead: ic('pin'), title: 'Location', trail: 'Off', to: 'Map' },
      ]} />
      {calls.length ? (
        <>
          <Section title="Recent calls" />
          <Group rows={[
            ...shown.map((x) => ({ key: x.id, lead: ic('call'), title: callDay(x.at), sub: SOURCE[x.source], trail: 'Remove', onPress: () => setDrop(x) })),
            ...(calls.length > RECENT && !all ? [{ key: 'all', title: 'See all', trail: String(calls.length), onPress: () => setAll(true) }] : []),
          ]} />
        </>
      ) : null}
      <Section title="Gifts" />
      <Group rows={[
        { lead: ic('gift'), title: 'Ideas', ...add(p.ideas, 'gifts') },
        { lead: ic('gift'), title: 'Last gift', ...add(p.lastGift, 'gifts') },
        { lead: ic('shirt'), title: 'Sizes', ...add(p.sizes, 'gifts') },
      ]} />
      <Sheet open={sheet === 'ways'} onClose={() => setSheet(null)} title={`Call ${firstName(p.name)}`}>
        {ways.map((w, i) => (
          <View key={w.key} style={{ gap: 4 }}>
            <Btn label={w.label} kind={i === 0 ? 'p' : 's'} onPress={() => void reach(w)} />
            <T size={13} lh={18} color="sub" center>{w.hint}</T>
          </View>
        ))}
      </Sheet>
      <Sheet open={sheet === 'call'} onClose={() => setSheet(null)} title="No number yet">
        <T size={15} lh={20} color="sub">{`Add a number to call ${firstName(p.name)}.`}</T>
        <Btn label="Add number" onPress={() => { setSheet(null); edit('phone'); }} />
        <Btn label="Cancel" kind="s" onPress={() => setSheet(null)} />
      </Sheet>
      <Sheet open={sheet === 'when'} onClose={() => setSheet(null)} title="When did you speak?">
        <Btn label="Today" onPress={() => logOn(dayKey())} />
        <Btn label="Yesterday" kind="s" onPress={() => logOn(addDays(dayKey(), -1))} />
        <DateField label="Pick a date" value={pickDay} max={dayKey()} onChange={(d) => setPickDay(d > dayKey() ? dayKey() : d)} />
        {pickDay ? <Btn label="Log this day" onPress={() => { logOn(pickDay); setPickDay(null); }} /> : null}
      </Sheet>
      <ConfirmSheet open={!!drop} title="Remove this call?" body={drop ? formatDay(dayKey(drop.at), 'long') : undefined} confirmLabel="Remove" danger
        onConfirm={() => { if (drop) useSquad.getState().removeCall(drop.id); setDrop(null); }} onCancel={() => setDrop(null)} />
    </Screen>
  );
}
