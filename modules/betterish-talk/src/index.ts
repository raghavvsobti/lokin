import { requireOptionalNativeModule } from 'expo-modules-core';

/** One call from the phone's call log. `dur` is in seconds. */
export type PhoneCall = { id: string; number: string; name: string | null; at: number; dur: number; dir: 'in' | 'out' };
/** One received SMS. Only who and when: the text is never read. */
export type Sms = { id: string; number: string; at: number };
/** What the background parts saw while Betterish was closed. */
export type TalkEvent =
  | { t: 'call'; key: string; app: 'phone' | 'whatsapp' | 'botim'; pid?: string; name: string; phone?: string; at: number; dur: number; video?: boolean; dir?: 'in' | 'out' }
  | { t: 'text'; key: string; app: 'whatsapp' | 'botim'; pid: string; at: number };
export type TalkStatus = { callLog: boolean; sms: boolean; listener: boolean };
/** Who is in Squad, for matching while Betterish is closed. Names lower case, phones the last 9 digits. */
export type RosterRow = { id: string; name: string; names: string[]; phones: string[] };
export type TalkOptions = { calls: boolean; apps: boolean; texts: boolean; suggest: boolean };

type Native = {
  status(): TalkStatus;
  openListenerSettings(): Promise<boolean>;
  setRoster(json: string): void;
  setOptions(json: string): void;
  readCalls(sinceMs: number): Promise<PhoneCall[]>;
  readSms(sinceMs: number): Promise<Sms[]>;
  /** Returns the queued events and clears the queue. */
  drain(): string;
  /** Contacts the person said "Not now" to from a notification. */
  skips(): string[];
};

/** Null on web, iOS, in tests and in any build without the module. */
export const BetterishTalk = process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE === '1'
  ? null : requireOptionalNativeModule<Native>('BetterishTalk');
