/** Short affirmations for the angel-number and through-the-day pings. Written for Betterish. First person, present tense, no dashes. */
export const AFFIRMATIONS: readonly string[] = [
  // Blessed and grateful
  'I am blessed.', 'I am grateful for this day.', 'My life is full of good things.', 'I have so much to be thankful for.',
  'Good things keep finding me.', 'I notice the small blessings today.', 'I am thankful for my body and my breath.',
  'I am grateful for the people who love me.', 'Every day gives me a new gift.', 'I count my wins, big and small.',
  'Gratitude opens every door for me.', 'I am exactly where I need to be.',
  // Lucky
  'I am lucky.', 'Luck is on my side today.', 'The right doors open for me.', 'I am always in the right place at the right time.',
  'Lucky breaks come to me easily.', 'Today something good will surprise me.', 'Life is working out in my favour.',
  'Chances come to me, and I take them.', 'I was born lucky, and I stay lucky.', 'Good timing follows me.',
  // Money
  'I attract money.', 'Money flows to me easily.', 'I am a magnet for wealth.', 'Money comes to me from expected and unexpected places.',
  'I am worthy of being rich.', 'My income grows every month.', 'I handle money wisely, and it grows.', 'Wealth is my natural state.',
  'I welcome money with open hands.', 'I earn well doing work I love.', 'Every rupee I spend comes back to me multiplied.',
  'My bank balance keeps rising.', 'Abundance is all around me.', 'I always have more than enough.', 'I am financially free.',
  'Rich ideas come to me every day.', 'I deserve every bit of wealth I receive.', 'Money loves me, and I love money.',
  // Success and work
  'I am successful.', 'I finish what I start.', 'My work makes a difference.', 'I am getting better every single day.',
  'I trust my skills.', 'Big opportunities are coming my way.', 'I am ready for my next level.', 'I create my own success.',
  'People are happy to work with me.', 'I make smart decisions with ease.', 'I am the one who makes it happen.',
  'My hard work is paying off.', 'Success is my habit.', 'I turn ideas into results.', 'I lead with calm and clarity.',
  // Self worth and confidence
  'I am enough.', 'I believe in myself.', 'I am proud of who I am becoming.', 'I deserve good things.', 'I am confident and strong.',
  'I speak with kindness to myself.', 'I trust my path.', 'I am worthy of love and respect.', 'I am becoming my best self.',
  'My voice matters.', 'I let go of what I cannot control.', 'I choose myself today.', 'I am allowed to take up space.',
  'I am my own biggest fan.', 'I am brave enough to begin.',
  // Health and calm
  'I am healthy and full of energy.', 'My body heals and grows stronger.', 'I breathe in calm and breathe out stress.',
  'I sleep deeply and wake up fresh.', 'My mind is clear and calm.', 'I choose peace over worry.', 'I move my body with joy.',
  'I nourish myself with good food.', 'I am safe and at ease.', 'Every cell in my body is thriving.', 'I give my body the rest it needs.',
  'Calm is my superpower.', 'I let today be easy.',
  // Love and people
  'I am loved.', 'I attract kind and loyal people.', 'My relationships grow stronger every day.', 'I give love freely and receive it fully.',
  'The right people are entering my life.', 'I am surrounded by people who lift me up.', 'My family is healthy and happy.',
  'I am a good friend, and I have good friends.', 'Love finds me easily.', 'I forgive, and I feel lighter.',
  // Universe and manifesting
  'The universe has my back.', 'What I want is already on its way.', 'I am aligned with my dreams.', 'My wishes are coming true.',
  'I see it, I believe it, I receive it.', 'Everything is happening for me, not to me.', 'I trust the timing of my life.',
  'My thoughts create my reality.', 'I am a powerful creator.', 'I only attract what is good for me.', 'My dreams are closer than ever.',
  'I already have what I asked for.', 'Miracles happen to me every day.', 'Signs are everywhere, and I see them.',
  'I am open to receive.', 'The best is yet to come.', 'I am living the life I asked for.', 'I attract what I am ready for.',
  // Joy and growth
  'I am happy.', 'Joy comes to me easily.', 'I find something to smile about today.', 'I grow through what I go through.',
  'Today I choose to be light.', 'I am excited about my future.', 'Every day I learn something new.', 'I let go and let good in.',
  'My energy is bright and clear.', 'I am free to be me.', 'Life is beautiful, and so am I.', 'I celebrate my progress.',
  'I am becoming unstoppable.', 'Each day is a fresh start.', 'I radiate good energy.', 'I am at peace with my past.',
  'My future is bright.', 'I keep my promises to myself.', 'I show up, and life shows up for me.',
];

/** Angel-number times: 1:11, 4:44 and 11:11, morning and night, as minutes of the day. */
export const ANGEL_MINS: readonly number[] = [71, 284, 671, 791, 1004, 1391];

/** The title for an angel time. */
export function angelTitle(min: number): string {
  const h = Math.floor(min / 60) % 12 || 12;
  const m = String(min % 60).padStart(2, '0');
  const at = `${h}:${m}`;
  if (at === '11:11') return '11:11. Make a wish.';
  if (at === '1:11') return '1:11. New beginnings.';
  if (at === '4:44') return '4:44. You are protected.';
  return `${at}. A sign for you.`;
}

/** Spare times through the waking day for extra affirmations, by how many a day. */
export const AFFIRM_SLOTS: Record<3 | 6, readonly number[]> = { 3: [570, 900, 1200], 6: [510, 630, 810, 930, 1080, 1230] };

/**
 * The affirmation for one slot of one day. Slots of a day never repeat each other, and the same
 * line does not come back for about ten days. Pure.
 */
export function affirmationFor(dayNumber: number, slot: number, perDay: number): string {
  const n = AFFIRMATIONS.length;
  return AFFIRMATIONS[(((dayNumber * Math.max(1, perDay) + slot) * 37) % n + n) % n]!;
}
