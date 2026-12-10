/**
 * Screens that do not yet meet a default of F14. The suite expects each listed screen to fail
 * that check, and fails when one starts to pass, so the list can only shrink. The group stage
 * deletes a name once its screen conforms.
 */
export const GAPS: Record<string, readonly string[]> = {
  'FOUND-Screen-01': [
    'Notes',
  ],
  'FOUND-Screen-02': [
    'AlarmEdit',
    'CarPart',
    'Celebrate',
    'ClothAdd',
    'ClothItem',
    'Fast',
    'GadgetAdd',
    'GadgetItem',
    'GoalAdd',
    'Habit',
    'HabitAdd',
    'HomeAdd',
    'ManifestAdd',
    'ManifestSession',
    'MedAdd',
    'MeditateAdd',
    'MeditatePlay',
    'Midnight',
    'NoteDraw',
    'NoteEdit',
    'Person',
    'PersonAdd',
    'RemindEdit',
    'SalonAdd',
    'SalonVisit',
    'SupplyAdd',
    'SupplyItem',
    'TodoEdit',
  ],
  'FOUND-Screen-03': [
    'Alarms',
    'Calendar',
    'Cards',
    'GymDay',
    'GymPlan',
    'Health',
    'Main',
    'NoteDraw',
    'NoteEdit',
    'Notes',
    'People',
    'Sips',
    'Supplies',
    'Things',
    'VisionBoard',
  ],
  'FOUND-Screen-04': [
    'Main',
    'Notes',
  ],
  'FOUND-Screen-06': [
    'Notes',
  ],
};
