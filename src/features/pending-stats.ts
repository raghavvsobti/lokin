/**
 * Canonical stats from F5.1 that no feature owns yet. Each one reports no data (`null`).
 * An owner moves its stats to `src/features/<feature>/selectors.ts`: declare the real
 * `StatMap` entry, register the real `defineStat`, and delete the line here (a stat
 * registered twice throws in dev). Until then screens keep their own counts.
 */
import { registerStats, type StatId } from '@/lib/stats';
import type { Day, DayRange } from '@/lib/time';

/** A record whose shape its owner has not declared yet. */
type Rec = Record<string, unknown>;

declare module '@/lib/stats' {
  interface StatMap {
    'habits.doneToday': { arg: void; value: number };
    'habits.plannedToday': { arg: void; value: number };
    'habits.mainStreak': { arg: void; value: number };
    'habits.bestStreak': { arg: void; value: number };
    'habits.streak': { arg: string; value: number };
    'habits.monthScore': { arg: { habitId: string; month: Day }; value: number };
    'habits.rate': { arg: DayRange; value: number };
    'habits.litDays': { arg: DayRange; value: Day[] };
    'habits.count': { arg: void; value: number };
    'habits.onDate': { arg: { day: Day; habit: string }; value: boolean };
    'tasks.openCount': { arg: void; value: number };
    'tasks.dueToday': { arg: void; value: number };
    'tasks.late': { arg: void; value: number };
    'tasks.doneIn': { arg: DayRange; value: number };
    'tasks.remindersDueToday': { arg: void; value: number };
    'tasks.remindersLate': { arg: void; value: number };
    'alarms.onCount': { arg: void; value: number };
    'brief.reviewedNights': { arg: DayRange; value: number };
    'pings.onCount': { arg: void; value: number };
    'shell.tabDots': { arg: void; value: { squad: boolean; glow: boolean; brain: boolean; stash: boolean } };
    'kids.count': { arg: void; value: number };
    'notes.liveCount': { arg: void; value: number };
    'notes.openChecklists': { arg: void; value: number };
    'notes.folderCount': { arg: string; value: number };
    'notes.binnedCount': { arg: void; value: number };
    'squad.overdueCalls': { arg: void; value: { personId: string; daysLate: number }[] };
    'squad.nextBirthday': { arg: void; value: { personId: string; inDays: number } };
    'squad.birthdaysOn': { arg: Day; value: string[] };
    'squad.tonightBirthdays': { arg: void; value: string[] };
    'squad.callLogs': { arg: string; value: Rec[] };
    'squad.sharingWithMe': { arg: void; value: number };
    'squad.iAmSharing': { arg: void; value: number };
    'calendar.nextEvent': { arg: void; value: Rec };
    'calendar.eventsOn': { arg: Day; value: Rec[] };
    'calendar.holidaysOn': { arg: Day; value: Rec[] };
    'calendar.isDayOff': { arg: Day; value: boolean };
    'calendar.fastOn': { arg: Day; value: Rec };
    'water.todayMl': { arg: void; value: number };
    'water.goalMl': { arg: void; value: number };
    'water.avgMl': { arg: number; value: number };
    'water.reminderLine': { arg: void; value: string };
    'gym.week': { arg: void; value: { done: number; planned: number } };
    'gym.streak': { arg: void; value: number };
    'gym.best': { arg: void; value: number };
    'gym.today': { arg: void; value: Rec };
    'gym.daysIn': { arg: DayRange; value: number };
    'sips.todayCups': { arg: void; value: number };
    'sips.todayMg': { arg: void; value: number };
    'sips.avgMg': { arg: number; value: number };
    'medicine.dueToday': { arg: void; value: Rec[] };
    'medicine.missed': { arg: DayRange; value: { medId: string; name: string; n: number }[] };
    'medicine.low': { arg: void; value: Rec[] };
    'medicine.expiring': { arg: number; value: Rec[] };
    'medicine.current': { arg: void; value: Rec[] };
    'medicine.withFood': { arg: void; value: Rec[] };
    'medicine.count': { arg: void; value: number };
    'sick.active': { arg: void; value: Rec };
    'sick.days': { arg: void; value: number };
    'salon.next': { arg: void; value: { inDays: number; lastDay: Day } };
    'glow.sleepLastNight': { arg: void; value: number };
    'glow.sleepAvg': { arg: number; value: number };
    'glow.stepsToday': { arg: void; value: number };
    'glow.eatOutCount': { arg: DayRange; value: number };
    'glow.emergencyCard': { arg: void; value: Rec };
    'journal.streak': { arg: void; value: number };
    'journal.goodDays': { arg: DayRange; value: number };
    'goals.activeCount': { arg: void; value: number };
    'reading.currentPage': { arg: void; value: { page: number; pages: number; title: string } };
    'reading.booksThisYear': { arg: void; value: number };
    'words.due': { arg: void; value: number };
    'words.bankCount': { arg: void; value: number };
    'words.lockedIn': { arg: void; value: number };
    'cards.due': { arg: void; value: number };
    'cards.kidDeckStats': { arg: string; value: Rec };
    'screentime.today': { arg: void; value: number };
    'screentime.diffYesterday': { arg: void; value: number };
    'recap.hasNew': { arg: void; value: boolean };
    'manifest.streak': { arg: void; value: number };
    'manifest.best': { arg: void; value: number };
    'manifest.doneToday': { arg: void; value: number };
    'manifest.leftToday': { arg: void; value: number };
    'manifest.count': { arg: void; value: number };
    'manifest.pictureCount': { arg: void; value: number };
    'zen.streak': { arg: void; value: number };
    'zen.best': { arg: void; value: number };
    'zen.minutesToday': { arg: void; value: number };
    'zen.sessionCount': { arg: void; value: number };
    'grow.skillCount': { arg: void; value: number };
    'grow.skillHours': { arg: { skillId: string; range: DayRange }; value: number };
    'grow.skillStreak': { arg: string; value: number };
    'grow.learnedCount': { arg: DayRange; value: number };
    'wardrobe.pieces': { arg: void; value: number };
    'wardrobe.inWash': { arg: void; value: number };
    'wardrobe.leastWorn': { arg: number; value: Rec[] };
    'wardrobe.fitsLogged': { arg: DayRange; value: number };
    'lists.toBuy': { arg: void; value: number };
    'lists.wishes': { arg: void; value: number };
    'lists.onList': { arg: string; value: boolean };
    'trips.upcoming': { arg: void; value: Rec[] };
    'trips.unpacked': { arg: void; value: number };
    'trips.next': { arg: void; value: { tripId: string; inDays: number } };
    'vault.docs': { arg: void; value: number };
    'vault.expiringSoon': { arg: number; value: number };
    'vault.expired': { arg: void; value: number };
    'vault.nextTicketDate': { arg: void; value: Day };
    'vault.lastBackupAgeDays': { arg: void; value: number };
    'vault.carPapers': { arg: void; value: Rec[] };
    'gadgets.count': { arg: void; value: number };
    'gadgets.missingBill': { arg: number; value: Rec[] };
    'gadgets.warrantiesEnding': { arg: number; value: Rec[] };
    'supplies.low': { arg: void; value: Rec[] };
    'home.choresDue': { arg: number; value: Rec[] };
    'car.partsDue': { arg: void; value: Rec[] };
    'car.nextService': { arg: void; value: { part: string; line: string } };
  }
}

const pending = (id: StatId) => ({ id, needs: [] as const, fn: () => null });

registerStats([
  pending('habits.doneToday'),
  pending('habits.plannedToday'),
  pending('habits.mainStreak'),
  pending('habits.bestStreak'),
  pending('habits.streak'),
  pending('habits.monthScore'),
  pending('habits.rate'),
  pending('habits.litDays'),
  pending('habits.count'),
  pending('habits.onDate'),
  pending('tasks.openCount'),
  pending('tasks.dueToday'),
  pending('tasks.late'),
  pending('tasks.doneIn'),
  pending('tasks.remindersDueToday'),
  pending('tasks.remindersLate'),
  pending('alarms.onCount'),
  pending('brief.reviewedNights'),
  pending('pings.onCount'),
  pending('shell.tabDots'),
  pending('kids.count'),
  pending('notes.liveCount'),
  pending('notes.openChecklists'),
  pending('notes.folderCount'),
  pending('notes.binnedCount'),
  pending('squad.overdueCalls'),
  pending('squad.nextBirthday'),
  pending('squad.birthdaysOn'),
  pending('squad.tonightBirthdays'),
  pending('squad.callLogs'),
  pending('squad.sharingWithMe'),
  pending('squad.iAmSharing'),
  pending('calendar.nextEvent'),
  pending('calendar.eventsOn'),
  pending('calendar.holidaysOn'),
  pending('calendar.isDayOff'),
  pending('calendar.fastOn'),
  pending('water.todayMl'),
  pending('water.goalMl'),
  pending('water.avgMl'),
  pending('water.reminderLine'),
  pending('gym.week'),
  pending('gym.streak'),
  pending('gym.best'),
  pending('gym.today'),
  pending('gym.daysIn'),
  pending('sips.todayCups'),
  pending('sips.todayMg'),
  pending('sips.avgMg'),
  pending('medicine.dueToday'),
  pending('medicine.missed'),
  pending('medicine.low'),
  pending('medicine.expiring'),
  pending('medicine.current'),
  pending('medicine.withFood'),
  pending('medicine.count'),
  pending('sick.active'),
  pending('sick.days'),
  pending('salon.next'),
  pending('glow.sleepLastNight'),
  pending('glow.sleepAvg'),
  pending('glow.stepsToday'),
  pending('glow.eatOutCount'),
  pending('glow.emergencyCard'),
  pending('journal.streak'),
  pending('journal.goodDays'),
  pending('goals.activeCount'),
  pending('reading.currentPage'),
  pending('reading.booksThisYear'),
  pending('words.due'),
  pending('words.bankCount'),
  pending('words.lockedIn'),
  pending('cards.due'),
  pending('cards.kidDeckStats'),
  pending('screentime.today'),
  pending('screentime.diffYesterday'),
  pending('recap.hasNew'),
  pending('manifest.streak'),
  pending('manifest.best'),
  pending('manifest.doneToday'),
  pending('manifest.leftToday'),
  pending('manifest.count'),
  pending('manifest.pictureCount'),
  pending('zen.streak'),
  pending('zen.best'),
  pending('zen.minutesToday'),
  pending('zen.sessionCount'),
  pending('grow.skillCount'),
  pending('grow.skillHours'),
  pending('grow.skillStreak'),
  pending('grow.learnedCount'),
  pending('wardrobe.pieces'),
  pending('wardrobe.inWash'),
  pending('wardrobe.leastWorn'),
  pending('wardrobe.fitsLogged'),
  pending('lists.toBuy'),
  pending('lists.wishes'),
  pending('lists.onList'),
  pending('trips.upcoming'),
  pending('trips.unpacked'),
  pending('trips.next'),
  pending('vault.docs'),
  pending('vault.expiringSoon'),
  pending('vault.expired'),
  pending('vault.nextTicketDate'),
  pending('vault.lastBackupAgeDays'),
  pending('vault.carPapers'),
  pending('gadgets.count'),
  pending('gadgets.missingBill'),
  pending('gadgets.warrantiesEnding'),
  pending('supplies.low'),
  pending('home.choresDue'),
  pending('car.partsDue'),
  pending('car.nextService'),
]);
