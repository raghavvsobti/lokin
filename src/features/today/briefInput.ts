import type { HabitsData } from '@/features/habits/types';
import { dayInfo, mainStreak, scheduledOn } from '@/features/habits/streak';
import { replay } from '@/features/habits/streak';
import { dueDate, isDoneNow } from '@/features/tasks/due';
import type { TasksData } from '@/features/tasks/types';
import { live } from '@/lib/record';
import { stat } from '@/lib/stats';
import { addDays, dayKey, type Ms } from '@/lib/time';
import type { BriefInput } from './brief';
import { MODE_CHIP, MODE_SUB } from './modeText';
import type { TodayData } from './types';

/** A stat another group owns, or null when it has no number yet or throws. */
function read<T>(get: () => T | null): T | null {
  try {
    return get();
  } catch {
    return null;
  }
}

export type BriefSources = { habits: HabitsData; tasks: TasksData; today: TodayData };

type Pronoun = 'them' | 'her' | 'him';

/** The Brief's input from the stores' data and the other groups' stats. Pure apart from the stat reads. */
export function makeBriefInput(src: BriefSources, at: Ms): BriefInput {
  const { habits: data, tasks, today } = src;
  {
    const day = dayKey(at);
    const tomorrow = addDays(day, 1);
    const modes = today.modeDays;
    const info = dayInfo(data, day, modes);
    const planned = data.habits.filter((h) => scheduledOn(h, day, modes));
    const todos = live(tasks.todos).filter((t) => t.doneAt === null);
    const main = todos.find((t) => t.main) ?? null;
    const streak = mainStreak(data, modes, day);
    const rep = replay(data.snapshots, data.boughtFreezes);
    const mode = modes[day] ?? 'Normal';
    const water = read(() => {
      const goal = stat('water.goalMl', undefined, at);
      const drunk = stat('water.todayMl', undefined, at);
      return goal && drunk !== null ? { goalMl: goal, drunkMl: drunk } : null;
    });
    const doses = read(() => stat('medicine.dueToday', undefined, at));
    const nextDose = null;
    const events = read(() => stat('calendar.eventsOn', day, at) as unknown as { title: string; time: number | null }[] | null) ?? [];
    const tomorrowEvents = read(() => stat('calendar.eventsOn', tomorrow, at) as unknown as { title: string; time: number | null }[] | null) ?? [];
    const overdue = read(() => stat('squad.overdueCalls', undefined, at)) ?? [];
    // Squad's stat carries the first name and pronoun; without a name there is no line (never "Someone").
    const top = [...overdue].sort((a, b) => b.daysLate - a.daysLate)[0] as { daysLate: number; name?: string; pronoun?: Pronoun | null } | undefined;
    const topName = top?.name?.trim().split(/\s+/)[0];
    const birthdayToday = read(() => stat('squad.birthdaysOn', day, at))?.[0] ?? null;
    const birthdayTomorrow = read(() => stat('squad.tonightBirthdays', undefined, at))?.[0] ?? null;
    return {
      habits: planned.map((h) => ({ id: h.id, name: h.name, time: h.time, done: info.done.includes(h.id) })),
      tomorrowHabits: data.habits.filter((h) => scheduledOn(h, tomorrow, modes)).map((h) => ({ name: h.name, time: h.time })),
      mode: mode === 'Normal' ? null : { name: mode, sub: `${MODE_CHIP[mode]}. ${MODE_SUB[mode]}.` },
      restDay: info.state === 'rest',
      streak: { n: streak.n, lit: info.state === 'lit', needed: info.needed, done: info.done.length, freezes: rep.freezes },
      events, tomorrowEvent: tomorrowEvents[0] ?? null,
      mainQuest: main ? { id: main.id, title: main.title, stepsLeft: main.steps.filter((s) => s.doneAt === null).length } : null,
      tasksDue: todos.filter((t) => t.due === day).length,
      tasksLate: todos.filter((t) => t.due !== null && t.due < day).length,
      remindersDue: live(tasks.reminders).filter((r) => !isDoneNow(r, day) && dueDate(r, day) === day).length,
      medicine: nextDose,
      dosesOpen: doses ? doses.reduce((n, d) => n + Math.max(0, d.planned - d.taken), 0) : null,
      call: topName ? { name: topName, pronoun: top?.pronoun ?? null } : null,
      birthdayToday, birthdayTomorrow, water,
      habitCount: data.habits.length,
    };
  }
}
