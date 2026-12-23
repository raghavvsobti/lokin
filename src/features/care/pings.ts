import { Platform } from 'react-native';

import { toast } from '@/ui';
import { requestNotifyPermission, usePings, type PingKind } from '@/lib/notify';

/** Can a ping of this kind ring? `off` is the Pings switch, `denied` is the phone's permission. */
export type PingGate = 'ok' | 'off' | 'denied';

/** Asks for the notification permission when a switch is turned on, and reads the Pings switch. */
export async function pingGate(kind: PingKind): Promise<PingGate> {
  if (!usePings.getState().on[kind]) return 'off';
  if (Platform.OS === 'web') return 'ok';
  return (await requestNotifyPermission()) === 'granted' ? 'ok' : 'denied';
}

const OFF: Partial<Record<PingKind, string>> = { refill: 'Refill pings are off in Settings, so no ping.' };

/** The words for a gate that did not open, or null when it did. */
export function gateLine(gate: PingGate, kind: PingKind): string | null {
  if (gate === 'ok') return null;
  if (gate === 'denied') return 'Notifications are off for Betterish on this phone, so no ping.';
  return OFF[kind] ?? 'Heads-up pings are off in Settings, so no ping.';
}

/** Say why no ping will ring. Returns true when one will. */
export function explainGate(gate: PingGate, kind: PingKind): boolean {
  const line = gateLine(gate, kind);
  if (line) toast(line);
  return line === null;
}
