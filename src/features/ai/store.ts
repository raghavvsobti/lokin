import { create, type BaseRecord } from '@/lib/record';
import type { MediaRef } from '@/lib/media';
import { persisted } from '@/lib/store';
import { dayKey, now, type Ms } from '@/lib/time';

import { addSpend, type Spend } from './spend';
import type { Pace, Tone } from './voice';

export const LANGS = ['Match me', 'Hinglish', 'English'] as const;
export type Lang = (typeof LANGS)[number];
/** How hard lokinAi goes on you. */
export const HEATS = ['Soft', 'Straight', 'Roast me'] as const;
export type Heat = (typeof HEATS)[number];

/** One line of the chat. `did` lists what lokinAi changed in the app for it. */
export type ChatMsg = BaseRecord & { role: 'user' | 'ai'; text: string; photos?: MediaRef[]; did?: string[]; failed?: boolean; /** Sent by the app for the person (a tapped check-in), so it is not shown as theirs. */ hidden?: boolean; /** lokinAi wrote first: an hourly nudge or a check-in, written on the phone with no model. */ nudge?: boolean };

export type AiData = {
  msgs: ChatMsg[];
  /** What lokinAi was asked to remember, or chose to. Shown and deletable in its settings. */
  facts: string[];
  /** The person read what is sent and said yes. */
  consent: boolean;
  /** Areas switched off by the person. Notes, vault and private are never readable, whatever this says. */
  hide: string[];
  lang: Lang;
  heat: Heat;
  /** Which model to use when the server has several. Null is the server's own choice. */
  provider: string | null;
  /** The flame button on the tab pages. */
  bubble: boolean;
  /** Two pings a day with what still needs doing. */
  checkins: boolean;
  /** One nudge an hour about what is still missing today. */
  hourly: boolean;
  /** Read answers out loud. */
  speak: boolean;
  /** The voice it reads with: an id from this device, or null for its usual one. */
  voice: string | null;
  pace: Pace;
  tone: Tone;
  /** After a spoken answer, listen again. */
  loop: boolean;
  /** Tokens used, by day and model. */
  spend: Spend[];
};

declare module '@/lib/store' {
  interface StoreDataMap {
    ai: AiData;
  }
}

export const MSG_CAP = 200;
export const FACT_CAP = 60;

export const empty = (): AiData => ({ msgs: [], facts: [], consent: false, hide: [], lang: 'Match me', heat: 'Straight', provider: null, bubble: true, checkins: true, hourly: true, speak: false, voice: null, pace: 'Normal', tone: 'Normal', loop: false, spend: [] });
/** Sample: one hello from the flame. */
export const seed = (at: Ms): AiData => ({ ...empty(), msgs: [create<ChatMsg>({ id: 'seed:ai:hello', role: 'ai', text: 'I am your flame. Ask me what needs work today, or tell me something to add.' }, at)] });

type AiActions = {
  push: (m: Pick<ChatMsg, 'role' | 'text'> & Partial<Pick<ChatMsg, 'photos' | 'did' | 'failed' | 'hidden'>>) => ChatMsg;
  /** lokinAi speaks first. Nudges from other days leave, and the same words are not said twice in a day. Null when already said. */
  nudge: (text: string) => ChatMsg | null;
  clearChat: () => void;
  /** Take lines out of the chat (a failed try, before trying again). */
  drop: (ids: readonly string[]) => void;
  remember: (fact: string) => boolean;
  forget: (fact: string) => void;
  setPrefs: (p: Partial<Pick<AiData, 'consent' | 'lang' | 'heat' | 'provider' | 'bubble' | 'checkins' | 'hourly' | 'speak' | 'voice' | 'pace' | 'tone' | 'loop'>>) => void;
  addSpend: (model: string, tin: number, tout: number) => void;
  clearSpend: () => void;
  setArea: (area: string, on: boolean) => void;
};

export const useAi = persisted('ai', {
  version: 4,
  empty,
  seed,
  // 3 added the voice and the token tally.
  // 4 added the hourly nudges.
  migrations: { 3: (old) => ({ ...empty(), ...old }), 4: (old) => ({ ...empty(), ...old }) },
  // The chat holds bits of everything, so it stays on this phone.
  sync: 'local',
  media: (d) => d.msgs.flatMap((m) => m.photos ?? []),
  actions: (set, get): AiActions => ({
    push: (m) => {
      const row = create<ChatMsg>(m);
      set((s) => ({ msgs: [...s.msgs, row].slice(-MSG_CAP) }));
      return row;
    },
    nudge: (text) => {
      const words = text.trim();
      const today = dayKey(now());
      const kept = get().msgs.filter((m) => !m.nudge || dayKey(m.createdAt) === today);
      if (!words || kept.some((m) => m.nudge && m.text === words)) { set({ msgs: kept }); return null; }
      const row = create<ChatMsg>({ role: 'ai', text: words, nudge: true });
      set({ msgs: [...kept, row].slice(-MSG_CAP) });
      return row;
    },
    clearChat: () => set({ msgs: [] }),
    drop: (ids) => set((s) => ({ msgs: s.msgs.filter((m) => !ids.includes(m.id)) })),
    remember: (fact) => {
      const f = fact.trim().slice(0, 300);
      if (!f || get().facts.some((x) => x.toLowerCase() === f.toLowerCase())) return false;
      set((s) => ({ facts: [...s.facts, f].slice(-FACT_CAP) }));
      return true;
    },
    forget: (fact) => set((s) => ({ facts: s.facts.filter((x) => x !== fact) })),
    setPrefs: (p) => set(p),
    addSpend: (model, tin, tout) => set((s) => ({ spend: addSpend(s.spend, dayKey(), model, tin, tout) })),
    clearSpend: () => set({ spend: [] }),
    setArea: (area, on) => set((s) => ({ hide: on ? s.hide.filter((x) => x !== area) : [...new Set([...s.hide, area])] })),
  }),
});
