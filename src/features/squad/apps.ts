/** Web and tests: other apps cannot be opened by package. Native does it (apps.native.ts). */
export async function openBotim(_phone: string): Promise<'opened' | 'missing'> {
  return 'missing';
}
