/**
 * Screens that do not yet meet a default of F14. The suite expects each listed screen to fail
 * that check, and fails when one starts to pass, so the list can only shrink. The group stage
 * deletes a name once its screen conforms.
 */
export const GAPS: Record<string, readonly string[]> = {
  'FOUND-Screen-01': [
  ],
  'FOUND-Screen-02': [
  ],
  'FOUND-Screen-03': [
    'People',
  ],
  'FOUND-Screen-04': [
  ],
  'FOUND-Screen-06': [
  ],
};
