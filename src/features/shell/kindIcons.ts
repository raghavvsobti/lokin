import type { PingKind } from '@/lib/notify';
import type { IconName } from '@/ui';

/** Colour and icon of every ping kind, for the Inbox rows. */
export const KIND_LOOK: Record<PingKind, { bg: string; icon: IconName }> = {
  habit: { bg: '#ff6a13', icon: 'today' },
  alarm: { bg: '#1d1d1f', icon: 'clock' },
  task: { bg: '#8b74ff', icon: 'check' },
  brief: { bg: '#1d1d1f', icon: 'doc' },
  water: { bg: '#2f9bff', icon: 'health' },
  medicine: { bg: '#2fbf71', icon: 'pill' },
  sip: { bg: '#b9773f', icon: 'cup' },
  gym: { bg: '#ff6a13', icon: 'walk' },
  salon: { bg: '#ff4f8b', icon: 'face' },
  wish: { bg: '#ff4f8b', icon: 'gift' },
  squad: { bg: '#8b74ff', icon: 'call' },
  calendar: { bg: '#8b74ff', icon: 'cal' },
  manifest: { bg: '#ff6a13', icon: 'grow' },
  zen: { bg: '#2fbf71', icon: 'moon' },
  learn: { bg: '#1d1d1f', icon: 'learn' },
  cards: { bg: '#1d1d1f', icon: 'learn' },
  words: { bg: '#1d1d1f', icon: 'pen' },
  reading: { bg: '#1d1d1f', icon: 'learn' },
  goal: { bg: '#ff6a13', icon: 'flag' },
  screentime: { bg: '#1d1d1f', icon: 'laptop' },
  refill: { bg: '#8b74ff', icon: 'bag' },
  gadget: { bg: '#8b74ff', icon: 'laptop' },
  car: { bg: '#8b74ff', icon: 'car' },
  home: { bg: '#8b74ff', icon: 'house' },
  vault: { bg: '#1d1d1f', icon: 'lock' },
  wardrobe: { bg: '#ff4f8b', icon: 'shirt' },
  packing: { bg: '#8b74ff', icon: 'case' },
  recap: { bg: '#1d1d1f', icon: 'chart' },
};
