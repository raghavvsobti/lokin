import type { PingKind } from '@/lib/notify';
import type { IconName } from '@/ui';

/** Colour and icon of every ping kind, for the Inbox rows. */
export const KIND_LOOK: Record<PingKind, { bg: string; icon: IconName }> = {
  habit: { bg: '#ff6a13', icon: 'today' },
  alarm: { bg: '#17140f', icon: 'clock' },
  task: { bg: '#cf3a1c', icon: 'check' },
  brief: { bg: '#17140f', icon: 'doc' },
  water: { bg: '#2f9bff', icon: 'health' },
  medicine: { bg: '#2fbf71', icon: 'pill' },
  sip: { bg: '#b9773f', icon: 'cup' },
  gym: { bg: '#ff6a13', icon: 'walk' },
  salon: { bg: '#d93a1b', icon: 'face' },
  wish: { bg: '#d93a1b', icon: 'gift' },
  squad: { bg: '#cf3a1c', icon: 'call' },
  calendar: { bg: '#cf3a1c', icon: 'cal' },
  manifest: { bg: '#ff6a13', icon: 'grow' },
  zen: { bg: '#2fbf71', icon: 'moon' },
  learn: { bg: '#17140f', icon: 'learn' },
  cards: { bg: '#17140f', icon: 'learn' },
  words: { bg: '#17140f', icon: 'pen' },
  reading: { bg: '#17140f', icon: 'learn' },
  goal: { bg: '#ff6a13', icon: 'flag' },
  screentime: { bg: '#17140f', icon: 'laptop' },
  refill: { bg: '#cf3a1c', icon: 'bag' },
  gadget: { bg: '#cf3a1c', icon: 'laptop' },
  car: { bg: '#cf3a1c', icon: 'car' },
  home: { bg: '#cf3a1c', icon: 'house' },
  vault: { bg: '#17140f', icon: 'lock' },
  wardrobe: { bg: '#d93a1b', icon: 'shirt' },
  packing: { bg: '#cf3a1c', icon: 'case' },
  recap: { bg: '#17140f', icon: 'chart' },
};
