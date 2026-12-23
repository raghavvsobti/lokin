/**
 * One turn of the chat: send, run what the model asks for, send the results, until it answers.
 * The model never touches the app. It names a tool, and `tools.ts` does it here on the phone.
 */
import { create } from 'zustand';

import { deepEqual } from '@/lib/deep';
import { readMediaBytes, type MediaRef } from '@/lib/media';
import { reconcile } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import type { StoreName } from '@/lib/store';
import { now } from '@/lib/time';

import { activeKey, loadKeys } from './keys';
import { systemPrompt } from './prompt';
import { AiError, type AiMessage } from './providers';
import { useAi, type ChatMsg } from './store';
import { runTool, toolsFor, writesOf } from './tools';

const STEPS = 8;
const HISTORY = 16;
export const MAX_PHOTOS = 4;

type Undo = { msgId: string; before: Map<StoreName, unknown>; after: Map<StoreName, unknown> };
type Live = {
  busy: boolean;
  /** What it is doing now, in words. */
  doing: string;
  /** A question waiting for a tap. */
  ask: { question: string; answer: (yes: boolean) => void; /** Set when it is a choice, not a yes or no. */ options?: readonly string[]; pick?: (v: string) => void } | null;
  undo: Undo | null;
};
/** What the chat screen shows while a turn runs. Not saved. */
export const useAiLive = create<Live>(() => ({ busy: false, doing: '', ask: null, undo: null }));

let turn = 0;
let line_: AbortController | null = null;

const DOING: Record<string, string> = { tick: 'Ticking it', tick_shopping: 'Ticking it', look: 'Looking', open_screen: 'Opening it', remember: 'Remembering' };

/** What went wrong, in words for a person. */
export const sayError = (e: unknown): string => sayKeyError(e, activeKey()?.name ?? 'The model');
export function sayKeyError(e: unknown, name: string): string {
  if (!(e instanceof AiError)) return 'Something broke on my side. Try again.';
  if (e.status === 0) return `I cannot reach ${name}. Check your connection and try again.`;
  if (e.status === 401 || e.status === 403 || /api[ _]key/i.test(e.detail)) return `${name} refused that key. Copy it again and save it in Flick settings.`;
  if (e.status === 402 || /credit|billing|quota/i.test(e.detail)) return `Your ${name} account is out of credit or over its limit. Top it up, or wait for it to reset.`;
  if (e.status === 429 || e.status === 529 || e.status === 503) return `${name} is busy or you hit its limit. Try again in a minute.`;
  if (e.status === 404) return `${name} does not know that model. Clear the model name in settings to use the usual one.`;
  return e.detail ? `${name} said no: ${e.detail}` : `${name} did not answer. Try again.`;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64(bytes: Uint8Array): string {
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out.push(B64[a >> 2]! + B64[((a & 3) << 4) | ((b ?? 0) >> 4)]! + (b === undefined ? '=' : B64[((b & 15) << 2) | ((c ?? 0) >> 6)]!) + (c === undefined ? '=' : B64[c & 63]!));
  }
  return out.join('');
}

async function imagesOf(photos: readonly MediaRef[]): Promise<{ mime: string; data: string }[]> {
  const out: { mime: string; data: string }[] = [];
  for (const p of photos) {
    const bytes = await readMediaBytes(p.path).catch(() => null);
    if (bytes) out.push({ mime: p.mime, data: base64(bytes) });
  }
  return out;
}

/** Stands in for the person before a nudge Flick sent on its own. Sent to the model, never shown. */
export const NUDGED = '(I said nothing. You checked in on me on your own, like you do every hour.)';

/** Earlier messages as plain text: old photos and tool steps are named, not sent again. */
export function history(msgs: readonly ChatMsg[]): AiMessage[] {
  const out: AiMessage[] = [];
  for (const m of msgs.filter((x) => !x.failed && x.deletedAt === null).slice(-HISTORY)) {
    if (m.role === 'user') out.push({ role: 'user', text: `${m.text}${m.photos?.length ? `\n(${m.photos.length} photo${m.photos.length > 1 ? 's' : ''} sent then)` : ''}`.trim() || '(photo)' });
    else {
      const text = [m.text, m.did?.length ? `(Changed then: ${m.did.join('; ')})` : ''].filter(Boolean).join('\n');
      // A nudge came with nobody asking. The model is told so, in a line the chat never shows.
      if (text && m.nudge && out[out.length - 1]?.role !== 'user') out.push({ role: 'user', text: NUDGED });
      if (text) out.push({ role: 'assistant', text });
    }
  }
  // A chat has to open with the person.
  while (out[0] && out[0].role !== 'user') out.shift();
  return out;
}

const askPerson = (question: string): Promise<boolean> =>
  new Promise((resolve) => {
    useAiLive.setState({ ask: { question, answer: (yes) => { useAiLive.setState({ ask: null }); resolve(yes); } } });
  });

/** A choice on screen. Null when the turn was stopped first. */
const askChoice = (question: string, options: readonly string[]): Promise<string | null> =>
  new Promise((resolve) => {
    const end = (v: string | null) => { useAiLive.setState({ ask: null }); resolve(v); };
    useAiLive.setState({ ask: { question, options, pick: end, answer: () => end(null) } });
  });

/** Stop waiting for this turn. What was already changed stays, and can be undone. */
export function stop(): void {
  turn += 1;
  line_?.abort();
  useAiLive.getState().ask?.answer(false);
  useAiLive.setState({ busy: false, doing: '', ask: null });
}

/** Send one message and see it through. */
export async function send(text: string, photos: readonly MediaRef[] = [], opts: { spoken?: boolean; /** The app asks for the person: the line is not shown as theirs. */ hidden?: boolean } = {}): Promise<void> {
  if (useAiLive.getState().busy || (!text.trim() && !photos.length)) return;
  const mine = ++turn;
  const current = () => mine === turn;
  const ai = useAi.getState();
  const before = history(ai.msgs);
  const sent = photos.slice(0, MAX_PHOTOS);
  const asked = ai.push({ role: 'user', text: text.trim(), ...(sent.length ? { photos: [...sent] } : {}), ...(opts.hidden ? { hidden: true } : {}) });
  useAiLive.setState({ busy: true, doing: 'Thinking', undo: null });
  const line = new AbortController();
  line_ = line;

  const did: string[] = [];
  const copies = new Map<StoreName, unknown>();
  let said = '';
  let error = '';
  try {
    const names = Object.fromEntries(sent.map((p, i) => [`P${i + 1}`, p]));
    const images = await imagesOf(sent);
    const label = sent.length ? `\n(Photos attached: ${Object.keys(names).join(', ')})` : '';
    const wire: AiMessage[] = [...before, { role: 'user', text: `${asked.text || 'What is this? File it where it belongs.'}${label}`, ...(images.length ? { images } : {}) }];
    await loadKeys();
    // One model for the whole turn: its own signed answers go back to it.
    const model = activeKey()?.provider;
    if (!model) throw new AiError(401);
    // Written once for the whole turn. The model signs its thinking against everything before it, so a
    // prompt that moved between steps (the clock, the digest after a change) made it refuse its own answer.
    const system = systemPrompt({ at: now(), name: useSettings.getState().name, ai: useAi.getState(), spoken: opts.spoken });
    const tools = toolsFor(useAi.getState().hide);
    for (let step = 0; step < STEPS; step++) {
      // Read fresh each step: an area switched off mid-turn is refused by the tool itself.
      const s = useAi.getState();
      const reply = await model.ask({ system, messages: wire, tools }, line.signal);
      // Counted even when the person pressed Stop: the service charged for it.
      if (reply.usage) useAi.getState().addSpend(model.model, reply.usage.in, reply.usage.out);
      if (!current()) break;
      if (reply.text) said = reply.text;
      if (!reply.calls.length) break;
      const results: { id: string; name: string; output: string }[] = [];
      for (const c of reply.calls) {
        if (!current()) break;
        useAiLive.setState({ doing: DOING[c.name] ?? 'Doing it' });
        for (const name of writesOf(c.name, c.input)) {
          const store = name as StoreName;
          if (!copies.has(store)) copies.set(store, registry.get(store)?.snapshot());
        }
        const r = await runTool(c.name, c.input, { photos: names, hide: s.hide, confirm: askPerson, choose: askChoice });
        if (r.did) did.push(r.did);
        results.push({ id: c.id, name: c.name, output: r.out });
      }
      if (!current()) break;
      wire.push({ role: 'assistant', raw: reply.raw }, { role: 'tool', results });
      useAiLive.setState({ doing: 'Thinking' });
      if (step === STEPS - 1 && !said) said = 'That took too many steps. Ask me for one part at a time.';
    }
  } catch (e) {
    // Stopping hangs up the line on purpose. That is not an error.
    if (current()) error = sayError(e);
  }

  if (did.length) void reconcile('flick').catch(() => undefined);
  const stopped = !current();
  if (stopped && !did.length) return;
  const words = [said, error].filter(Boolean).join('\n\n') || (stopped ? 'Stopped.' : did.length ? 'Done.' : 'I have nothing to add.');
  const row = useAi.getState().push({ role: 'ai', text: words, ...(did.length ? { did } : {}), ...(error && !said && !did.length ? { failed: true } : {}) });
  const changed = [...copies].filter(([k, v]) => !deepEqual(v, registry.get(k)?.snapshot()));
  const undo = changed.length ? { msgId: row.id, before: new Map(changed), after: new Map(changed.map(([k]) => [k, registry.get(k)?.snapshot()] as const)) } : null;
  useAiLive.setState(stopped ? { undo } : { busy: false, doing: '', undo });
}

/** Take back everything the last turn changed. False when something else has changed there since. */
export function undoLast(): boolean {
  const u = useAiLive.getState().undo;
  if (!u) return false;
  useAiLive.setState({ undo: null });
  for (const [k, v] of u.after) if (!deepEqual(v, registry.get(k)?.snapshot())) return false;
  for (const [k, v] of u.before) registry.get(k)?.restore(v);
  void reconcile('flick-undo').catch(() => undefined);
  return true;
}
