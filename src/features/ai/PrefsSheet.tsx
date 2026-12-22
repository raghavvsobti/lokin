import { View } from 'react-native';

import { Btn, Group, Seg, Sheet, T, Toggles, toast } from '@/ui';

import { visible } from './areas';
import type { AiStatus } from './engine';
import { HEATS, LANGS, useAi } from './store';
import { canSpeak } from './voice';

const NAME: Record<string, string> = { claude: 'Claude', gemini: 'Gemini', openai: 'Other' };

/** How lokinAi talks, what it may see, and what it remembers. */
export function PrefsSheet({ open, onClose, status }: { open: boolean; onClose: () => void; status: AiStatus | null }) {
  const s = useAi();
  const models = status?.providers ?? [];
  const model = models.find((p) => p.id === s.provider) ?? models[0];
  return (
    <Sheet open={open} onClose={onClose} title="lokinAi">
      <T w={600}>Language</T>
      <Seg options={LANGS} value={s.lang} onChange={(lang) => s.setPrefs({ lang })} />
      <T w={600}>How hard it goes on you</T>
      <Seg options={HEATS} value={s.heat} onChange={(heat) => s.setPrefs({ heat })} />
      {models.length > 1 && model ? (
        <>
          <T w={600}>Brain</T>
          <Seg options={models.map((p) => NAME[p.id] ?? p.id)} value={NAME[model.id] ?? model.id} onChange={(v) => s.setPrefs({ provider: models.find((p) => (NAME[p.id] ?? p.id) === v)?.id ?? null })} />
        </>
      ) : null}
      {model ? <T size={14} lh={19} color="sub">{`Answers come from ${NAME[model.id] ?? model.id}, ${model.model}.`}</T> : null}
      <Toggles rows={[
        { title: 'Flame button', sub: 'On Today, Squad, Glow, Brain, Stash and More', on: s.bubble, onChange: (bubble) => s.setPrefs({ bubble }) },
        { title: 'Two check-ins a day', sub: 'After lunch and in the evening, with what still needs doing', on: s.checkins, onChange: (checkins) => s.setPrefs({ checkins }) },
        ...(canSpeak() ? [{ title: 'Read answers out loud', on: s.speak, onChange: (speak: boolean) => s.setPrefs({ speak }) }] : []),
      ]} />
      <T w={600}>What it remembers</T>
      {s.facts.length ? (
        <Group rows={s.facts.map((f) => ({ key: f, title: f, trail: 'Forget', onPress: () => { s.forget(f); toast('Forgotten.', { action: { label: 'Undo', onPress: () => { s.remember(f); } } }); } }))} />
      ) : <T size={14} lh={19} color="sub">Nothing yet. Tell it “remember that…”</T>}
      <T w={600}>What it sees</T>
      <T size={14} lh={19} color="sub">Notes, the vault, the private log and time capsules are always sealed. Phone numbers never leave this phone.</T>
      <Toggles rows={visible([]).map((a) => ({ title: a.name, on: !s.hide.includes(a.key), onChange: (on: boolean) => s.setArea(a.key, on) }))} />
      <View style={{ gap: 8 }}>
        <Btn kind="s" label="Clear this chat" onPress={() => { s.clearChat(); onClose(); }} />
        <Btn label="Done" onPress={onClose} />
      </View>
    </Sheet>
  );
}
