import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { haptic } from '@/lib/haptics';
import { openUrl } from '@/lib/open-url';
import { HERO, useTheme } from '@/theme';
import { Btn, Field, Seg, T, toast } from '@/ui';

import { sayKeyError } from './engine';
import { keyProblem, pickKey, removeKey, saveKey, setModel, useAiKeys } from './keys';
import { guess, listModels, MODELS, OPENAI_BASE, PROVIDERS, type KeyInfo, type ModelOption, type ProviderId } from './providers';
import { useAi } from './store';

/** One choice in a list: its name, a line about it, and a tag. */
export function ModelRow({ m, on, onPress }: { m: ModelOption; on: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => { haptic.tap(); onPress(); }} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={[m.name, m.tag, m.line].filter(Boolean).join('. ')}
      style={{ minHeight: 56, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, borderWidth: on ? 2 : 1.5, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.fill : 'transparent', flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? c.ink : c.sub, alignItems: 'center', justifyContent: 'center' }}>
        {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.ink }} /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <T w={600} lh={22}>{m.name}</T>
          {m.tag ? <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: HERO.butter }}><T size={12} lh={16} w={700} color="#17140f">{m.tag}</T></View> : null}
        </View>
        {m.line ? <T size={14} lh={19} color="sub">{m.line}</T> : null}
      </View>
    </Pressable>
  );
}

/**
 * Pick who thinks: the service, its model, and your own key for it. The key is tried once, then
 * kept in this phone's keystore.
 */
export function KeyBox({ onSaved }: { onSaved?: () => void }) {
  const { c } = useTheme();
  const keys = useAiKeys((s) => s.keys);
  const want = useAi((s) => s.provider);
  const [id, setId] = useState<ProviderId>(() => pickKey(keys, want) ?? 'claude');
  const [key, setKey] = useState('');
  const [chosen, setChosen] = useState<Partial<Record<ProviderId, string>>>({});
  const [base, setBase] = useState('');
  const [more, setMore] = useState<Partial<Record<ProviderId, ModelOption[]>>>({});
  const [help, setHelp] = useState(false);
  const [replace, setReplace] = useState(false);
  const [busy, setBusy] = useState<'save' | 'list' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const p = PROVIDERS.find((x) => x.id === id)!;
  const who = p.name === 'Other' ? 'That service' : p.name;
  const saved = keys[id];
  const model = saved ? saved.model || p.model : chosen[id] ?? p.model;
  const typed: KeyInfo = { key, model, base };

  const pick = (next: ProviderId) => {
    setId(next);
    setError(null);
    setReplace(false);
    // With a key saved, one tap switches who answers.
    if (keys[next]) useAi.getState().setPrefs({ provider: next });
  };
  const type = (v: string) => {
    setKey(v);
    setError(null);
    const g = guess(v);
    if (g && g !== id) setId(g);
  };
  const pickModel = (m: string) => {
    setError(null);
    if (saved) void setModel(id, m);
    else setChosen((x) => ({ ...x, [id]: m }));
  };
  const run = async (kind: 'save' | 'list', job: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    try { await job(); } catch (e) { setError(sayKeyError(e, who)); } finally { setBusy(null); }
  };
  const save = () => {
    const bad = keyProblem(id, typed);
    if (bad) { setError(bad); return; }
    void run('save', async () => {
      await saveKey(id, typed);
      setKey('');
      setReplace(false);
      toast('Key works. Saved on this device.');
      onSaved?.();
    });
  };
  const seeAll = () => {
    const k = saved ?? typed;
    if (!k.key.trim()) { setError('Paste your key first. The list comes from your account.'); return; }
    if (id === 'openai' && k.base?.trim() && !/^https:\/\//.test(k.base.trim())) { setError('The address must start with https://'); return; }
    void run('list', async () => {
      const list = await listModels(id, k);
      if (list.length) setMore((x) => ({ ...x, [id]: list }));
      else setError('That account lists no chat models.');
    });
  };

  const known = MODELS[id];
  const extra = (more[id] ?? []).filter((m) => !known.some((x) => x.id === m.id));
  const shown = [...known, ...extra];
  // A model picked from the long list earlier still shows, before the list is loaded again.
  const options = model && !shown.some((m) => m.id === model) ? [{ id: model, name: model }, ...shown] : shown;
  const asking = !saved || replace;
  const box = { minHeight: 50, borderRadius: 16, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.fill, paddingHorizontal: 14, justifyContent: 'center' as const };

  return (
    <View style={{ gap: 12 }}>
      <Seg options={PROVIDERS.map((x) => x.name)} value={p.name} onChange={(v) => pick(PROVIDERS.find((x) => x.name === v)!.id)} />

      {asking ? (
        <View style={{ gap: 10 }}>
          <T w={600}>{`${p.name === 'Other' ? 'Your' : `Your ${p.name}`} key`}</T>
          <View style={box}>
            <Field value={key} onChangeText={type} placeholder={`Paste it here, ${p.hint}`} accessibilityLabel={`${p.name} key`} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" />
          </View>
          {id === 'openai' ? (
            <View style={box}><Field value={base} onChangeText={setBase} placeholder={OPENAI_BASE} accessibilityLabel="Address" autoCapitalize="none" autoCorrect={false} /></View>
          ) : null}
          <Btn kind="s" label={help ? 'Hide the steps' : 'How do I get one?'} onPress={() => setHelp((x) => !x)} />
          {help ? (
            <View testID="key-steps" style={{ gap: 10 }}>
              <T w={600}>{p.name === 'Other' ? 'How to use another service' : `How to get a ${p.name} key`}</T>
              {p.steps.map((t, i) => (
                <View key={t} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><T size={13} lh={17} w={700} color={c.onink}>{String(i + 1)}</T></View>
                  <T size={15} lh={21} style={{ flex: 1 }}>{t}</T>
                </View>
              ))}
              <Btn kind="s" label="Open the key page" onPress={() => { void openUrl(p.keyUrl); }} />
            </View>
          ) : null}
        </View>
      ) : null}

      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        <T w={600}>Model</T>
        {options.map((m) => <ModelRow key={m.id} m={m} on={m.id === model} onPress={() => pickModel(m.id)} />)}
        {more[id] ? null : <Btn kind="s" label={busy === 'list' ? 'Loading' : options.length ? 'See every model' : 'Show the models'} disabled={busy !== null} onPress={seeAll} />}
      </View>

      {error ? <T size={15} lh={20} color="danger" accessibilityLiveRegion="polite">{error}</T> : null}
      {asking ? <Btn label={busy === 'save' ? 'Checking the key' : 'Save key'} disabled={busy !== null} onPress={save} /> : null}
      {saved ? (
        <View style={{ gap: 8 }}>
          <T size={15} lh={21} color="sub">{`Key saved, ending ${saved.key.slice(-4)}.`}</T>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn kind="s" label={replace ? 'Keep this key' : 'Replace key'} style={{ flex: 1 }} onPress={() => setReplace((x) => !x)} />
            <Btn kind="s" label="Remove key" color="danger" style={{ flex: 1 }} onPress={() => { void removeKey(id).then(() => toast('Key removed.')); }} />
          </View>
        </View>
      ) : null}
      <T size={13} lh={18} color="sub">Your key stays on this device and goes only to the service you picked. You pay that service for what you use, so set a monthly limit there.</T>
    </View>
  );
}
