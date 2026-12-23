import { useEffect, useState } from 'react';
import { AppState, View } from 'react-native';

import { useCloud } from '@/lib/cloud';
import { haptic } from '@/lib/haptics';
import { go } from '@/lib/routes';
import { dayKey, useDayKey } from '@/lib/time';
import { relDay } from '@/lib/format';
import { Btn, Card, Icon, Sheet, T, Toggles, toast } from '@/ui';

import { BetterishTalk } from '../../../modules/betterish-talk/src';
import { firstName } from './logic';
import { TRACK_OFF, useSquad, type Suggestion, type Track } from './store';
import { askFor, canTrack, syncTalk } from './talk';
import { callLine } from './talk-labels';

const NO_STATUS = { callLog: false, sms: false, listener: false };

/** What Android has granted. Read again each time Betterish comes back to the front. */
function useTalkStatus() {
  const [st, setSt] = useState(() => BetterishTalk?.status() ?? NO_STATUS);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setSt(BetterishTalk?.status() ?? NO_STATUS); });
    return () => sub.remove();
  }, []);
  return [st, () => setSt(BetterishTalk?.status() ?? NO_STATUS)] as const;
}

/** The Squad row that opens the switches. Null where tracking is not possible (web, iOS, older APKs). */
export function useTrackRow(open: () => void) {
  const track = useSquad((s) => s.track) ?? TRACK_OFF;
  if (!canTrack) return null;
  const on = [track.calls && 'calls', track.apps && 'WhatsApp and Botim', track.texts && 'texts'].filter(Boolean) as string[];
  return {
    lead: <Icon name="list" size={22} />,
    title: 'Call and text log',
    sub: on.length ? `Logging ${on.join(', ')}` : 'Log calls and texts with your Squad',
    onPress: open,
  };
}

export function TrackSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const track: Track = useSquad((s) => s.track) ?? TRACK_OFF;
  const [st, refresh] = useTalkStatus();
  const synced = useCloud((s) => !!s.user);
  useEffect(() => { if (open) refresh(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (patch: Partial<Track>) => { useSquad.getState().setTrack(patch); haptic.select(); void syncTalk(); };

  const turn = async (key: 'calls' | 'apps' | 'texts' | 'suggest', v: boolean) => {
    if (!v) { set({ [key]: false }); return; }
    if (key === 'calls' || key === 'texts') {
      const ok = await askFor(key);
      refresh();
      if (!ok) { toast(key === 'calls' ? 'Allow call log access to log calls.' : 'Allow SMS access to log texts.'); return; }
    }
    set({ [key]: true });
    if (key === 'apps' && !(BetterishTalk?.status().listener)) void BetterishTalk?.openListenerSettings();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Call and text log">
      <T size={15} lh={21} color="sub">Betterish logs calls and texts with people in your Squad, with how long each call ran. It reads them on this phone, and message text is never read. {synced ? 'Your account syncs the calls, so the web shows when you last spoke. Texts stay on this phone.' : 'Nothing leaves your phone.'}</T>
      <Toggles rows={[
        { title: 'Phone calls', sub: st.callLog || !track.calls ? 'From your call log' : 'Call log access is off', on: track.calls && st.callLog, onChange: (v) => void turn('calls', v) },
        { title: 'WhatsApp and Botim', sub: !track.apps || st.listener ? 'Calls and messages, from their notifications' : 'Notification access is off', on: track.apps, onChange: (v) => void turn('apps', v) },
        { title: 'Text messages', sub: st.sms || !track.texts ? 'Who texted you and when' : 'SMS access is off', on: track.texts && st.sms, onChange: (v) => void turn('texts', v) },
        { title: 'Ask to add new people', sub: 'After a call of a minute or more with a saved contact', on: track.suggest, onChange: (v) => void turn('suggest', v) },
      ]} />
      {track.apps && !st.listener ? (
        <View style={{ gap: 8 }}>
          <Btn label="Allow notification access" onPress={() => void BetterishTalk?.openListenerSettings()} />
          <T size={14} lh={20} color="sub">If Android says the setting is restricted: open App info for Betterish, tap the three dots at the top, then Allow restricted settings. Come back and try again.</T>
        </View>
      ) : null}
      <Btn label="Done" kind="s" onPress={onClose} />
    </Sheet>
  );
}

function SuggestCard({ g, today }: { g: Suggestion; today: string }) {
  const add = () => {
    const id = useSquad.getState().addSuggested(g.key);
    if (!id) return;
    haptic.success();
    toast(`${firstName(g.name)} is in your Squad.`);
    go('Person', { id });
  };
  return (
    <Card>
      <View style={{ gap: 4 }}>
        <T size={17} lh={23} w={600}>{`You spoke with ${g.name}`}</T>
        <T size={14} lh={20} color="sub">{`${callLine({ app: g.app, durationSec: g.durationSec })}, ${relDay(dayKey(g.at), today).toLowerCase()}`}</T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <Btn label="Add to Squad" onPress={add} style={{ flexGrow: 1 }} />
        <Btn label="Not now" kind="s" onPress={() => { useSquad.getState().skipSuggest(g.key); haptic.select(); }} style={{ flexGrow: 1 }} />
      </View>
    </Card>
  );
}

/** "You spoke with Rohit": saved contacts outside Squad you had a real call with. `focus` comes from the notification. */
export function Suggestions({ focus, max = 3 }: { focus?: string; max?: number }) {
  const list = useSquad((s) => s.suggest) ?? [];
  const today = useDayKey();
  const [ask, setAsk] = useState<string | null>(null);
  useEffect(() => {
    if (!focus) return;
    void syncTalk().then(() => { if ((useSquad.getState().suggest ?? []).some((g) => g.key === focus)) setAsk(focus); });
  }, [focus]);
  const g = ask ? list.find((x) => x.key === ask) : undefined;
  if (!canTrack) return null;
  return (
    <>
      {list.slice(0, max).map((x) => <SuggestCard key={x.key} g={x} today={today} />)}
      <Sheet open={!!g} onClose={() => setAsk(null)} title={g ? `Add ${firstName(g.name)} to Squad?` : ''}>
        {g ? <T size={15} lh={21} color="sub">{`${callLine({ app: g.app, durationSec: g.durationSec })}, ${relDay(dayKey(g.at), today).toLowerCase()}.`}</T> : null}
        <Btn label="Add to Squad" onPress={() => { const id = g ? useSquad.getState().addSuggested(g.key) : null; setAsk(null); if (id) { haptic.success(); go('Person', { id }); } }} />
        <Btn label="Not now" kind="s" onPress={() => { if (g) useSquad.getState().skipSuggest(g.key); setAsk(null); }} />
      </Sheet>
    </>
  );
}
