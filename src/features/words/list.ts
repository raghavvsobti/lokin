/**
 * The bundled offline word list for Word drop and the Word bank.
 * Each entry: word, how to say it, kind, meaning, example, level.
 */
export type Level = 'Easy' | 'Medium' | 'Advanced';

export type Word = { word: string; say: string; kind: string; mean: string; ex: string; level: Level };

type Raw = [string, string, string, string, string, Level];

const RAW: Raw[] = [
  ['Laconic', 'luh-KON-ik', 'adjective', 'Using very few words.', 'He replied “k”. Very laconic.', 'Advanced'],
  ['Ebullient', 'ih-BUL-yent', 'adjective', 'Full of energy and joy.', 'She was ebullient after the concert.', 'Advanced'],
  ['Equanimity', 'ek-wuh-NIM-ih-tee', 'noun', 'Staying calm when things get hard.', 'He took the bad news with equanimity.', 'Advanced'],
  ['Ephemeral', 'ih-FEM-er-ul', 'adjective', 'Lasting a very short time.', 'Stories are ephemeral. Gone in a day.', 'Advanced'],
  ['Ubiquitous', 'yoo-BIK-wih-tus', 'adjective', 'Found everywhere.', 'Coffee shops are ubiquitous in this city.', 'Advanced'],
  ['Serendipity', 'ser-un-DIP-ih-tee', 'noun', 'A lucky find you were not looking for.', 'Meeting her at the airport was pure serendipity.', 'Advanced'],
  ['Pragmatic', 'prag-MAT-ik', 'adjective', 'Dealing with things in a practical way.', 'Be pragmatic. Book the cheaper flight.', 'Medium'],
  ['Resilient', 'rih-ZIL-yent', 'adjective', 'Able to bounce back fast.', 'Kids are more resilient than we think.', 'Medium'],
  ['Meticulous', 'muh-TIK-yuh-lus', 'adjective', 'Very careful about small details.', 'Her notes are meticulous.', 'Medium'],
  ['Candid', 'KAN-did', 'adjective', 'Honest and direct.', 'Thanks for the candid feedback.', 'Medium'],
  ['Eloquent', 'EL-uh-kwent', 'adjective', 'Speaking well and clearly.', 'His toast was short and eloquent.', 'Medium'],
  ['Tenacious', 'tuh-NAY-shus', 'adjective', 'Not giving up easily.', 'A tenacious player chases every ball.', 'Medium'],
  ['Benevolent', 'buh-NEV-uh-lent', 'adjective', 'Kind and wanting to help.', 'A benevolent neighbour fed our cat.', 'Medium'],
  ['Cacophony', 'kuh-KOF-uh-nee', 'noun', 'A harsh mix of loud sounds.', 'Traffic at 6 pm is a cacophony.', 'Advanced'],
  ['Quixotic', 'kwik-SOT-ik', 'adjective', 'Idealistic in a way that is not practical.', 'A quixotic plan to read 100 books in a month.', 'Advanced'],
  ['Sanguine', 'SANG-gwin', 'adjective', 'Hopeful, even when things look bad.', 'He stayed sanguine about the results.', 'Advanced'],
  ['Obfuscate', 'OB-fuh-skayt', 'verb', 'Make something unclear on purpose.', 'The fine print obfuscates the fees.', 'Advanced'],
  ['Perfunctory', 'per-FUNK-tuh-ree', 'adjective', 'Done with little care, just to get it done.', 'A perfunctory “gm” in the group chat.', 'Advanced'],
  ['Magnanimous', 'mag-NAN-ih-mus', 'adjective', 'Generous, especially to a rival.', 'She was magnanimous after the win.', 'Advanced'],
  ['Ineffable', 'in-EF-uh-bul', 'adjective', 'Too great to put into words.', 'The view from the top was ineffable.', 'Advanced'],
  ['Petrichor', 'PET-rih-kor', 'noun', 'The smell of rain on dry earth.', 'First rain of June. Petrichor everywhere.', 'Advanced'],
  ['Halcyon', 'HAL-see-un', 'adjective', 'Calm and happy, often about the past.', 'The halcyon days of summer vacation.', 'Advanced'],
  ['Lucid', 'LOO-sid', 'adjective', 'Clear and easy to understand.', 'A lucid explanation in two lines.', 'Medium'],
  ['Mellifluous', 'muh-LIF-loo-us', 'adjective', 'Sweet and smooth to hear.', 'Her mellifluous voice filled the room.', 'Advanced'],
  ['Nonchalant', 'non-shuh-LAHNT', 'adjective', 'Calm and not worried at all.', 'He was nonchalant before the exam.', 'Medium'],
  ['Ostentatious', 'os-ten-TAY-shus', 'adjective', 'Showy, made to impress.', 'An ostentatious gold phone case.', 'Advanced'],
  ['Paradigm', 'PAIR-uh-dime', 'noun', 'A model or way of thinking.', 'Remote work shifted the paradigm.', 'Medium'],
  ['Reticent', 'RET-ih-sent', 'adjective', 'Quiet about your thoughts or feelings.', 'He is reticent about his new job.', 'Advanced'],
  ['Stoic', 'STOH-ik', 'adjective', 'Enduring pain without complaining.', 'She stayed stoic through the long wait.', 'Medium'],
  ['Taciturn', 'TAS-ih-turn', 'adjective', 'Saying very little by nature.', 'Her taciturn uncle only nods.', 'Advanced'],
  ['Vicarious', 'vy-KAIR-ee-us', 'adjective', 'Felt through someone else’s experience.', 'Vicarious joy from her travel reels.', 'Advanced'],
  ['Wistful', 'WIST-ful', 'adjective', 'Gently sad and longing.', 'A wistful look at old photos.', 'Medium'],
  ['Zealous', 'ZEL-us', 'adjective', 'Very eager and passionate.', 'A zealous fan at every match.', 'Medium'],
  ['Alacrity', 'uh-LAK-rih-tee', 'noun', 'Cheerful readiness.', 'She said yes with alacrity.', 'Advanced'],
  ['Brevity', 'BREV-ih-tee', 'noun', 'Using few words. Being short.', 'Brevity is the soul of wit.', 'Medium'],
  ['Cogent', 'KOH-jent', 'adjective', 'Clear and convincing.', 'A cogent case for a four-day week.', 'Advanced'],
  ['Diligent', 'DIL-ih-jent', 'adjective', 'Careful and hardworking.', 'A diligent student revises daily.', 'Easy'],
  ['Empathy', 'EM-puh-thee', 'noun', 'Feeling what someone else feels.', 'Empathy makes a good friend.', 'Easy'],
  ['Frugal', 'FROO-gul', 'adjective', 'Careful not to waste money.', 'A frugal trip with home-cooked food.', 'Easy'],
  ['Gregarious', 'grih-GAIR-ee-us', 'adjective', 'Loves being around people.', 'My cousin is gregarious at every party.', 'Medium'],
  ['Hubris', 'HYOO-bris', 'noun', 'Too much pride.', 'Skipping practice before the final was hubris.', 'Advanced'],
  ['Impeccable', 'im-PEK-uh-bul', 'adjective', 'Without any fault.', 'Impeccable timing, as always.', 'Medium'],
  ['Jubilant', 'JOO-bih-lent', 'adjective', 'Very happy, like after a win.', 'The jubilant crowd danced all night.', 'Easy'],
  ['Kindred', 'KIN-drid', 'adjective', 'Alike in nature.', 'We are kindred spirits.', 'Medium'],
  ['Languid', 'LANG-gwid', 'adjective', 'Slow and relaxed.', 'A languid Sunday afternoon.', 'Advanced'],
  ['Mundane', 'mun-DAYN', 'adjective', 'Ordinary and dull.', 'Even mundane chores feel better with music.', 'Easy'],
  ['Nostalgia', 'no-STAL-juh', 'noun', 'A warm longing for the past.', 'Old songs bring nostalgia.', 'Easy'],
  ['Opulent', 'OP-yuh-lent', 'adjective', 'Rich and luxurious.', 'An opulent ballroom.', 'Medium'],
  ['Placid', 'PLAS-id', 'adjective', 'Calm and peaceful.', 'The lake was placid at dawn.', 'Medium'],
  ['Quaint', 'KWAYNT', 'adjective', 'Charming in an old way.', 'A quaint café in the hills.', 'Easy'],
  ['Rapport', 'ra-POR', 'noun', 'An easy bond with someone.', 'They built rapport over cricket.', 'Medium'],
  ['Sagacious', 'suh-GAY-shus', 'adjective', 'Wise and sharp.', 'My grandmother gives sagacious advice.', 'Advanced'],
  ['Trepidation', 'trep-ih-DAY-shun', 'noun', 'Fear about what is coming.', 'He opened the results with trepidation.', 'Advanced'],
  ['Unwavering', 'un-WAY-ver-ing', 'adjective', 'Steady, not changing.', 'Her unwavering support helped.', 'Medium'],
  ['Verbose', 'ver-BOHS', 'adjective', 'Using too many words.', 'A verbose email that could be one line.', 'Medium'],
  ['Whimsical', 'WIM-zih-kul', 'adjective', 'Playful and a little odd.', 'A whimsical mural of flying cats.', 'Medium'],
  ['Zenith', 'ZEE-nith', 'noun', 'The highest point.', 'Her career hit its zenith last year.', 'Medium'],
  ['Aplomb', 'uh-PLOM', 'noun', 'Calm confidence under pressure.', 'He gave the speech with aplomb.', 'Advanced'],
  ['Bucolic', 'byoo-KOL-ik', 'adjective', 'About pleasant country life.', 'A bucolic weekend at the farm.', 'Advanced'],
  ['Capricious', 'kuh-PRISH-us', 'adjective', 'Changing mood suddenly.', 'Spring weather is capricious.', 'Advanced'],
  ['Dichotomy', 'dy-KOT-uh-mee', 'noun', 'A split into two opposite parts.', 'The dichotomy of work and rest.', 'Advanced'],
  ['Effervescent', 'ef-er-VES-ent', 'adjective', 'Bubbly and lively.', 'Her effervescent laugh.', 'Advanced'],
  ['Fastidious', 'fa-STID-ee-us', 'adjective', 'Very picky about detail and neatness.', 'He is fastidious about his shoes.', 'Advanced'],
  ['Garrulous', 'GAIR-uh-lus', 'adjective', 'Talking a lot, often about small things.', 'The garrulous taxi driver knew everyone.', 'Advanced'],
  ['Idiosyncrasy', 'id-ee-oh-SING-kruh-see', 'noun', 'A habit that is odd and personal.', 'Dipping fries in a milkshake is his idiosyncrasy.', 'Advanced'],
  ['Juxtapose', 'JUK-stuh-pohz', 'verb', 'Place side by side to compare.', 'The photo juxtaposes old and new buildings.', 'Advanced'],
  ['Lethargic', 'luh-THAR-jik', 'adjective', 'Slow and low on energy.', 'Feeling lethargic after a big lunch.', 'Medium'],
  ['Nefarious', 'nih-FAIR-ee-us', 'adjective', 'Wicked or criminal.', 'A nefarious plan to steal the last cookie.', 'Advanced'],
  ['Obstinate', 'OB-stih-nit', 'adjective', 'Refusing to change your mind.', 'An obstinate toddler at bedtime.', 'Medium'],
  ['Pensive', 'PEN-siv', 'adjective', 'Deep in thought.', 'A pensive walk by the sea.', 'Medium'],
  ['Rhetoric', 'RET-er-ik', 'noun', 'Speech meant to persuade.', 'Big rhetoric, few details.', 'Medium'],
  ['Scrupulous', 'SKROO-pyuh-lus', 'adjective', 'Careful to do what is right.', 'A scrupulous accountant.', 'Advanced'],
  ['Tranquil', 'TRANG-kwil', 'adjective', 'Quiet and calm.', 'A tranquil morning before work.', 'Easy'],
  ['Undulate', 'UN-juh-layt', 'verb', 'Move in waves.', 'The fields undulate in the wind.', 'Advanced'],
  ['Vivacious', 'vih-VAY-shus', 'adjective', 'Lively and full of fun.', 'A vivacious host who knows everyone.', 'Medium'],
  ['Wanderlust', 'WON-der-lust', 'noun', 'A strong wish to travel.', 'Wanderlust hits every December.', 'Easy'],
  ['Ambivalent', 'am-BIV-uh-lent', 'adjective', 'Having mixed feelings.', 'I am ambivalent about the new phone.', 'Medium'],
  ['Benign', 'bih-NINE', 'adjective', 'Gentle and harmless.', 'A benign joke, no offence meant.', 'Medium'],
  ['Conundrum', 'kuh-NUN-drum', 'noun', 'A confusing problem.', 'Pizza or pasta. The eternal conundrum.', 'Medium'],
  ['Deference', 'DEF-er-ens', 'noun', 'Polite respect.', 'In deference to my grandmother, we ate early.', 'Advanced'],
  ['Eclectic', 'ih-KLEK-tik', 'adjective', 'Drawn from many styles.', 'An eclectic playlist, from jazz to techno.', 'Medium'],
  ['Fortitude', 'FOR-tih-tood', 'noun', 'Courage in pain or trouble.', 'She showed fortitude through recovery.', 'Advanced'],
  ['Gratitude', 'GRAT-ih-tood', 'noun', 'Being thankful.', 'Three lines of gratitude every night.', 'Easy'],
  ['Humble', 'HUM-bul', 'adjective', 'Not proud or showy.', 'Humble even after the big win.', 'Easy'],
  ['Inquisitive', 'in-KWIZ-ih-tiv', 'adjective', 'Curious and asking questions.', 'An inquisitive kid asks “why” all day.', 'Easy'],
  ['Lament', 'luh-MENT', 'verb', 'Express sadness about something.', 'Fans lament the lost final.', 'Medium'],
  ['Mitigate', 'MIT-ih-gayt', 'verb', 'Make something less bad.', 'Sunscreen mitigates the burn.', 'Medium'],
  ['Novice', 'NOV-is', 'noun', 'A beginner.', 'A novice at the gym, but showing up.', 'Easy'],
  ['Persevere', 'per-suh-VEER', 'verb', 'Keep going despite trouble.', 'Persevere through week three.', 'Easy'],
  ['Replete', 'rih-PLEET', 'adjective', 'Filled with something.', 'A table replete with sweets.', 'Advanced'],
  ['Solace', 'SOL-is', 'noun', 'Comfort in sadness.', 'Music was her solace.', 'Medium'],
  ['Tenuous', 'TEN-yoo-us', 'adjective', 'Very weak or thin.', 'A tenuous Wi-Fi signal.', 'Advanced'],
  ['Venerate', 'VEN-er-ayt', 'verb', 'Respect deeply.', 'They venerate their grandparents.', 'Advanced'],
  ['Ardent', 'AR-dent', 'adjective', 'Very enthusiastic.', 'An ardent reader of thrillers.', 'Medium'],
  ['Bliss', 'BLIS', 'noun', 'Perfect happiness.', 'Rain, tea and a book. Bliss.', 'Easy'],
  ['Cordial', 'KOR-jul', 'adjective', 'Warm and friendly.', 'A cordial chat with the new neighbour.', 'Easy'],
  ['Elated', 'ih-LAY-tid', 'adjective', 'Very happy and excited.', 'Elated to get the offer letter.', 'Easy'],
  ['Feasible', 'FEE-zuh-bul', 'adjective', 'Possible to do.', 'Is a 5 am run feasible?', 'Easy'],
  ['Genuine', 'JEN-yoo-in', 'adjective', 'Real and sincere.', 'A genuine smile.', 'Easy'],
  ['Hustle', 'HUS-ul', 'verb', 'Work hard and fast.', 'Hustle now, rest on Sunday.', 'Easy'],
  ['Integrity', 'in-TEG-rih-tee', 'noun', 'Being honest and having strong values.', 'Integrity is doing right when no one sees.', 'Easy'],
  ['Keen', 'KEEN', 'adjective', 'Eager or sharp.', 'Keen to learn the guitar.', 'Easy'],
  ['Mindful', 'MYND-ful', 'adjective', 'Aware of the present.', 'Mindful eating, no phone at dinner.', 'Easy'],
  ['Optimist', 'OP-tih-mist', 'noun', 'Someone who expects good things.', 'An optimist sees the half-full glass.', 'Easy'],
  ['Prudent', 'PROO-dent', 'adjective', 'Wise and careful about the future.', 'A prudent buy before the price hike.', 'Medium'],
  ['Vigilant', 'VIJ-ih-lent', 'adjective', 'Watchful for danger.', 'Stay vigilant on crowded trains.', 'Medium'],
];

export const WORDS: Word[] = RAW.map(([word, say, kind, mean, ex, level]) => ({ word, say, kind, mean, ex, level }));

const BY_WORD = new Map(WORDS.map((w) => [w.word.toLowerCase(), w]));

export function lookup(word: string): Word | undefined {
  return BY_WORD.get(word.toLowerCase());
}

/** Lower case with accents removed, so "CAFE" finds "café". */
export const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Offline search: words that start with the query first, then words or meanings that contain it. Max 20. */
export function search(q: string, list: readonly Word[] = WORDS): Word[] {
  const s = fold(q.trim());
  if (!s) return [];
  const starts = list.filter((w) => fold(w.word).startsWith(s));
  const has = list.filter((w) => !starts.includes(w) && (fold(w.word).includes(s) || fold(w.mean).includes(s)));
  return [...starts, ...has].slice(0, 20);
}
