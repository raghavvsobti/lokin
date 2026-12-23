/**
 * What an alarm says: one line for what it is for, and a roast that gets worse with each snooze.
 * The lines are Betterish's own, so none of them is pinned on a famous name. Pure: the ringer on the
 * phone gets the whole table once and picks from it with Betterish closed.
 */

export const TOPICS = ['wake', 'gym', 'water', 'medicine', 'study', 'work', 'zen', 'sleep', 'people', 'food', 'general'] as const;
export type Topic = (typeof TOPICS)[number];

export const ROAST_LANGS = ['Hinglish', 'English', 'Off'] as const;
export type RoastLang = (typeof ROAST_LANGS)[number];

/** First match wins, so the narrow ones sit above the broad ones. */
const WORDS: readonly [Topic, RegExp][] = [
  ['medicine', /\b(medicine|medicines|meds?|pills?|tablets?|vitamins?|dose|dawai|dawa|syrup|insulin|supplements?|creatine)\b/i],
  ['water', /\b(water|hydrate|paani|pani)\b/i],
  ['gym', /\b(gym|workout|work out|exercise|run|running|jog|walk|lift|legs?|chest|push|pull|cardio|yoga|cricket|football|swim|badminton|padel|sport)\b/i],
  ['zen', /\b(zen|meditat\w*|pray\w*|pooja|puja|paath|path|namaz|breathe|mandir|gratitude|manifest\w*|journal)\b/i],
  ['study', /\b(study|read|reading|book|exam|class|learn|course|revise|homework|padhai|padhna|school|college|practice)\b/i],
  ['people', /\b(call|birthday|mom|mum|mummy|dad|papa|wish|friend|family|date|anniversary|pick ?up)\b/i],
  ['food', /\b(eat|lunch|dinner|breakfast|cook|meal|tiffin|khana|snack)\b/i],
  ['wake', /\b(wake|wakeup|morning|get up|uth|subah|rise|sehri|suhoor)\b/i],
  ['sleep', /\b(sleep|bed|bedtime|night|sona|wind down|lights out)\b/i],
  ['work', /\b(work|office|meeting|standup|stand-up|report|email|deadline|shift|client|invoice|task)\b/i],
];

/** What an alarm is for, from its ping kind first and its name second. An early one with no clue is a wake-up. */
export function topicOf(label: string, ping?: string, timeMin?: number): Topic {
  if (ping === 'medicine') return 'medicine';
  if (ping === 'water') return 'water';
  for (const [t, re] of WORDS) if (re.test(label)) return t;
  return timeMin !== undefined && timeMin >= 240 && timeMin < 540 && (!label.trim() || label.trim() === 'Alarm') ? 'wake' : 'general';
}

export const QUOTES: Record<Topic, readonly string[]> = {
  wake: [
    'The bed is warm. So is the version of you that got up.',
    'Win the first five minutes. The day follows.',
    'Nobody ever bragged about the extra nine minutes.',
    'You set this alarm on a good day. Trust that person.',
    'Feet on the floor. That is the whole plan.',
    'The sun already showed up. Your turn.',
    'One quiet hour now buys a calm day later.',
  ],
  gym: [
    'You never come home sorry that you went.',
    'Show up tired. Leave proud.',
    'Strong is a pile of days you did not feel like it.',
    'The heaviest weight in the gym is the front door.',
    'One set. Then decide.',
    'Your body keeps every promise you keep.',
  ],
  water: [
    'Half your tiredness is thirst.',
    'One glass. Ten seconds. Better head.',
    'Your brain is mostly water. Top it up.',
    'Drink first. Then blame the day.',
  ],
  medicine: [
    'Thirty seconds now. Your body does the rest.',
    'Healing is boring. Do the boring thing.',
    'Take care of you the way you take care of them.',
    'Small dose, big favour to tomorrow.',
  ],
  study: [
    'One page is still ahead of zero.',
    'Hard now, easy in the exam hall.',
    'Open the book. Your brain will catch up.',
    'You are building a mind nobody can take off you.',
    'Twenty five minutes. Phone in the other room.',
  ],
  work: [
    'Do the ugly task first. The rest is downhill.',
    'Start rough. Fix later. Start.',
    'One clear hour beats a busy day.',
    'Done is what pays. Perfect sends invoices late.',
  ],
  zen: [
    'Sit. Breathe. Nothing is chasing you.',
    'Ten slow breaths and the day gets quieter.',
    'The mind is restless. Practice is patient.',
    'Do your part. Let go of the result.',
  ],
  sleep: [
    'Tomorrow starts now. Lights down.',
    'The phone will be there. The sleep will not.',
    'Rest is part of the work.',
    'Close the day. You did enough.',
  ],
  people: [
    'Two minutes from you makes someone’s week.',
    'They will remember that you called.',
    'You are never too busy. You are out of practice.',
    'Say it today. Later has a bad record.',
  ],
  food: [
    'Eat like you like yourself.',
    'Real food, sitting down, no screen.',
    'You cannot run on chai and hope.',
    'Feed the machine that does everything for you.',
  ],
  general: [
    'You asked for this reminder. Past you was right.',
    'Small thing, done now, gone from your head.',
    'Do it before you can argue with it.',
    'Two minutes. Then it is behind you.',
    'The best time was earlier. The next best is this ring.',
  ],
};

/** Roasts by how many times it was snoozed: the first, the second, the third, then all after that. */
type Levels = readonly [readonly string[], readonly string[], readonly string[], readonly string[]];
type RoastTable = { any: Levels } & Partial<Record<Topic, Levels>>;

const HINGLISH: RoastTable = {
  any: [
    ['Achha? Paanch minute? Pehli baar suna hai.', 'Theek hai. Itna toh banta hai. Bas ek baar.', 'Snooze daba diya. Shuruaat ho gayi drama ki.'],
    ['Phir se? Bhai, alarm hoon, lori nahi.', 'Do baar ho gaya. Kumbhkaran bhi impress hai.', 'Tu snooze daba raha hai ya piano baja raha hai?'],
    ['Bohot ho gaya. Kitni baar snooze karega?', 'Teen baar. Ab toh mujhe sharam aa rahi hai.', 'Itni mehnat snooze pe? Kaam pe karta toh CEO hota.'],
    ['Chhod de. Main hi resign kar deta hoon.', 'Tera alarm nahi, tera ex hoon. Baar baar bulata hai, phir ignore.', 'Ab mummy ko bulana padega.'],
  ],
  wake: [
    ['Paanch minute aur? Yeh paanch minute kal bhi the.', 'So ja. Sapne mein hi office chala jaana.', 'Bistar se rishta pakka hai kya?'],
    ['Suraj uth gaya. Uski toh chhutti bhi nahi hoti.', 'Phir so gaya? Takiya bhi thak gaya hai tujhse.', 'Do snooze. Subah ab dopahar ban rahi hai.'],
    ['Bohot ho gaya. Kitni baar snooze karega? Uth ja.', 'Doodhwala, paperwala, padosi. Sab uth gaye. Tu?', 'Itna toh hibernate bhi nahi karte bhaalu.'],
    ['Uth ja bhai. Ab toh neend bhi bol rahi hai bas.', 'Raat ko philosopher, subah ko aloo.', 'Abhi nahi utha toh seedha Good Night bol dete hain.'],
  ],
  gym: [
    ['Dumbbell ne poocha, bhai aa raha hai na?', 'Paanch minute baad bhi weight utna hi hoga.'],
    ['Membership bhari hai ya daan kiya hai?', 'Snooze reps count nahi hote.'],
    ['Teen set snooze ke. Biceps kahan hain?', 'Gym wale ne tujhe missing person maan liya hai.'],
    ['Leg day se itna darr? Horror movie nahi hai.', 'Body banani thi. Bahana ban gaya.'],
  ],
  water: [
    ['Paani hai bhai. Bitcoin nahi. Pi le.', 'Glass uthana hai, pahaad nahi.'],
    ['Kidney ne group chhod diya.', 'Cactus bhi tujhse zyada peeta hai.'],
    ['Teen baar taal diya. Tu insaan hai ya khakhra?', 'Rajasthan bhi itna sookha nahi hai.'],
    ['Ab kidney khud call karegi.', 'Kishmish banne ka plan hai kya?'],
  ],
  medicine: [
    ['Dawai hai, EMI nahi. Aage mat khiska.', 'Do second ka kaam hai. Le le.'],
    ['Phir taal diya? Doctor ne time likha tha, mood nahi.', 'Goli chhoti hai. Bahana bada.'],
    ['Teen baar. Ab sach mein le le, please.', 'Mazaak khatam. Dawai le, phir so ja.'],
    ['Bas ab le le. Tera theek rehna zaroori hai.', 'No roast. Dawai le le yaar.'],
  ],
  study: [
    ['Kitaab kaat-ti nahi hai. Khol le.', 'Paanch minute baad bhi syllabus utna hi hai.'],
    ['Sharma ji ka beta do chapter kar chuka.', 'Snooze ka paper hota toh topper hota tu.'],
    ['Teen baar? Book ne tujhe block kar diya.', 'Padhai se itna door toh Neptune bhi nahi.'],
    ['Exam mein bhi snooze button dhoondhega kya?', 'Chal, ek page. Bas ek.'],
  ],
  work: [
    ['Kaam khud nahi hoga. Check kiya maine.', 'Deadline ko snooze nahi hota.'],
    ['Boss online hai. Tu offline zindagi jee raha hai.', 'Do baar taala. Kaam ne bachche de diye.'],
    ['Teen snooze. LinkedIn pe likh de: Snooze Specialist.', 'Kaam pahaad ho gaya, tu trekking bhi nahi karta.'],
    ['Salary bhi snooze ho jaaye toh?', 'Chal, do minute ka pehla step. Kar.'],
  ],
};

const ENGLISH: RoastTable = {
  any: [
    ['Five more minutes. Never heard that one.', 'Fine. You get one.', 'And so the drama begins.'],
    ['Again? I am an alarm, not a lullaby.', 'Twice now. Sleeping Beauty is taking notes.', 'Are you snoozing or playing the piano?'],
    ['Enough. How many times are you going to snooze?', 'Three. I am embarrassed for both of us.', 'With this much effort you would run a company.'],
    ['I quit. Find another alarm.', 'You keep calling me back, then ignoring me. Toxic.', 'Next time I am calling your mother.'],
  ],
  wake: [
    ['The same five minutes as yesterday?', 'You and that pillow. Is it serious?'],
    ['The sun is up. It never gets a day off.', 'Your pillow is tired of you.'],
    ['Enough snoozing. Get up.', 'Bears hibernate less.'],
    ['Philosopher at night, potato by morning.', 'Shall we go straight to good night?'],
  ],
  gym: [
    ['The dumbbell asked about you.', 'It weighs the same in five minutes.'],
    ['Is that a membership or a donation?', 'Snoozes do not count as reps.'],
    ['Three sets of snooze. Where are the biceps?', 'The gym has filed a missing person report.'],
    ['It is leg day, not a horror film.', 'You wanted a body. You built an excuse.'],
  ],
  water: [
    ['It is a glass, not a mountain.', 'Water. It is free. Drink it.'],
    ['Your kidneys left the group chat.', 'A cactus drinks more than you.'],
    ['Three times. Are you a person or a cracker?', 'Deserts are worried about you.'],
    ['Your kidneys will call you themselves.', 'Is the plan to become a raisin?'],
  ],
  medicine: [
    ['It is two seconds. Take it.', 'The doctor wrote a time, not a mood.'],
    ['Tiny pill. Huge excuse.', 'Put it off once more and I tell your doctor.'],
    ['That is three. Take it for real now, please.', 'Jokes over. Pill, then nap.'],
    ['No roast. Please take it.', 'You staying well matters. Take it.'],
  ],
  study: [
    ['The book does not bite.', 'The syllabus is the same size in five minutes.'],
    ['Someone else is on chapter two.', 'You would top the snooze exam.'],
    ['The book has blocked you.', 'Neptune is closer to studying than you are.'],
    ['Will you look for snooze in the exam too?', 'One page. Only one.'],
  ],
  work: [
    ['The work will not do itself. I checked.', 'Deadlines have no snooze.'],
    ['Your boss is online. You are horizontal.', 'You left it twice. It had babies.'],
    ['Put it on LinkedIn: Snooze Specialist.', 'The pile is a mountain and you do not hike.'],
    ['What if your salary hits snooze?', 'Two-minute first step. Go.'],
  ],
};

const TABLES: Record<Exclude<RoastLang, 'Off'>, RoastTable> = { Hinglish: HINGLISH, English: ENGLISH };

/** The roasts for a topic, one list for each snooze level. Empty when roasts are off. */
export function roastsFor(topic: Topic, lang: RoastLang): readonly (readonly string[])[] {
  if (lang === 'Off') return [];
  const t = TABLES[lang];
  return t[topic] ?? t.any;
}

/** One roast for snooze number `n` (1 is the first). `pick` keeps it the same through one ring. */
export function roast(topic: Topic, lang: RoastLang, n: number, pick = 0): string | null {
  const levels = roastsFor(topic, lang);
  if (!levels.length || n < 1) return null;
  const list = levels[Math.min(n, levels.length) - 1]!;
  return list[Math.abs(pick) % list.length]!;
}

/** The line for a topic. `pick` is usually the day number, so it changes daily. */
export const quote = (topic: Topic, pick = 0): string => QUOTES[topic][Math.abs(pick) % QUOTES[topic].length]!;

/** What the slider says when it is for this. */
export const SLIDE: Record<Topic, string> = {
  wake: 'slide, I am up', gym: 'slide, I am going', water: 'slide, I am drinking', medicine: 'slide, I am taking it', study: 'slide, book open', work: 'slide, on it',
  zen: 'slide to begin', sleep: 'slide, good night', people: 'slide, I will call', food: 'slide, time to eat', general: 'slide, on it',
};
