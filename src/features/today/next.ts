import { useStat } from '@/lib/stats';

/** Birthdays at the coming midnight (people whose birthday is tomorrow), from Squad's stat. */
export function useTonight(): { id: string; name: string }[] {
  const names = useStat('squad.tonightBirthdays') ?? [];
  return names.map((name, i) => ({ id: `${i}:${name}`, name }));
}
