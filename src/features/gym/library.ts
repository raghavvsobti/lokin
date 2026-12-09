/** The exercise library: 120 moves in five muscle groups, each with form tips and a YouTube demo search. */

export const MUSCLES = ['Back', 'Chest', 'Legs', 'Arms', 'Core'] as const;
export type Muscle = (typeof MUSCLES)[number];

export type Exercise = { name: string; muscle: Muscle; gear: string; tips: string[] };

const LIST: Record<Muscle, [string, string][]> = {
  Back: [['Lat pulldown', 'Machine'], ['Seated row', 'Machine'], ['Deadlift', 'Barbell'], ['Pull-up', 'Body weight'], ['Single arm row', 'Dumbbell'], ['Face pull', 'Cable'], ['Barbell row', 'Barbell'], ['T-bar row', 'Barbell'], ['Chest supported row', 'Dumbbell'], ['Close grip pulldown', 'Cable'], ['Straight arm pulldown', 'Cable'], ['Rack pull', 'Barbell'], ['Pendlay row', 'Barbell'], ['Inverted row', 'Body weight'], ['Shrug', 'Dumbbell'], ['Back extension', 'Body weight'], ['Good morning', 'Barbell'], ['Meadows row', 'Barbell'], ['Machine row', 'Machine'], ['Reverse fly', 'Dumbbell'], ['Kettlebell swing', 'Kettlebell'], ['Assisted pull-up', 'Machine'], ['Seal row', 'Barbell'], ['Wide grip cable row', 'Cable']],
  Chest: [['Bench press', 'Barbell'], ['Incline press', 'Dumbbell'], ['Push-up', 'Body weight'], ['Cable fly', 'Cable'], ['Dips', 'Body weight'], ['Shoulder press', 'Dumbbell'], ['Lateral raise', 'Dumbbell'], ['Dumbbell bench press', 'Dumbbell'], ['Incline bench press', 'Barbell'], ['Decline bench press', 'Barbell'], ['Pec deck', 'Machine'], ['Chest press machine', 'Machine'], ['Dumbbell fly', 'Dumbbell'], ['Low to high cable fly', 'Cable'], ['Overhead press', 'Barbell'], ['Arnold press', 'Dumbbell'], ['Front raise', 'Dumbbell'], ['Cable lateral raise', 'Cable'], ['Upright row', 'Barbell'], ['Rear delt fly', 'Machine'], ['Landmine press', 'Barbell'], ['Close grip bench press', 'Barbell'], ['Incline push-up', 'Body weight'], ['Machine shoulder press', 'Machine']],
  Legs: [['Squat', 'Barbell'], ['Lunges', 'Dumbbell'], ['Leg press', 'Machine'], ['Calf raise', 'Machine'], ['Romanian deadlift', 'Barbell'], ['Leg curl', 'Machine'], ['Leg extension', 'Machine'], ['Bulgarian split squat', 'Dumbbell'], ['Goblet squat', 'Dumbbell'], ['Hack squat', 'Machine'], ['Front squat', 'Barbell'], ['Hip thrust', 'Barbell'], ['Glute bridge', 'Body weight'], ['Step-up', 'Dumbbell'], ['Walking lunges', 'Dumbbell'], ['Sumo deadlift', 'Barbell'], ['Seated calf raise', 'Machine'], ['Hip abduction', 'Machine'], ['Hip adduction', 'Machine'], ['Box jump', 'Body weight'], ['Wall sit', 'Body weight'], ['Nordic curl', 'Body weight'], ['Smith machine squat', 'Machine'], ['Cable kickback', 'Cable']],
  Arms: [['Bicep curl', 'Dumbbell'], ['Hammer curl', 'Dumbbell'], ['Tricep pushdown', 'Cable'], ['Skull crusher', 'Barbell'], ['Chin-up', 'Body weight'], ['Barbell curl', 'Barbell'], ['Preacher curl', 'Machine'], ['Concentration curl', 'Dumbbell'], ['Cable curl', 'Cable'], ['Incline curl', 'Dumbbell'], ['Spider curl', 'Dumbbell'], ['EZ bar curl', 'Barbell'], ['Reverse curl', 'Barbell'], ['Overhead tricep extension', 'Dumbbell'], ['Rope pushdown', 'Cable'], ['Tricep kickback', 'Dumbbell'], ['Bench dips', 'Body weight'], ['Diamond push-up', 'Body weight'], ['JM press', 'Barbell'], ['Wrist curl', 'Dumbbell'], ['Reverse wrist curl', 'Dumbbell'], ["Farmer's carry", 'Dumbbell'], ['Zottman curl', 'Dumbbell'], ['Cable overhead extension', 'Cable']],
  Core: [['Plank', 'Body weight'], ['Hanging leg raise', 'Body weight'], ['Cable crunch', 'Cable'], ['Russian twist', 'Body weight'], ['Dead bug', 'Body weight'], ['Side plank', 'Body weight'], ['Crunch', 'Body weight'], ['Bicycle crunch', 'Body weight'], ['Ab wheel rollout', 'Ab wheel'], ['Mountain climber', 'Body weight'], ['Leg raise', 'Body weight'], ['Flutter kicks', 'Body weight'], ['Hollow hold', 'Body weight'], ['Bird dog', 'Body weight'], ['Pallof press', 'Cable'], ['Woodchopper', 'Cable'], ['V-up', 'Body weight'], ['Toe touch', 'Body weight'], ['Reverse crunch', 'Body weight'], ['Sit-up', 'Body weight'], ['Dragon flag', 'Body weight'], ['Bear crawl', 'Body weight'], ['Heel taps', 'Body weight'], ['Stir the pot', 'Swiss ball']],
};

const TIPS: Record<string, string[]> = {
  'Lat pulldown': ['Grip a little wider than your shoulders.', 'Pull the bar to your upper chest. Lead with your elbows.', 'Let it rise slowly. Do not swing.'],
  'Seated row': ['Sit tall with a slight bend in your knees.', 'Pull the handle to your belly and squeeze your shoulder blades.', 'Do not lean back to move the weight.'],
  Deadlift: ['Bar over the middle of your feet.', 'Flat back, chest up, push the floor away.', 'Keep the bar against your legs all the way up.'],
  'Bench press': ['Feet flat, shoulder blades pinched.', 'Lower the bar to your lower chest.', 'Press up and slightly back over your shoulders.'],
  Squat: ['Feet shoulder width, toes slightly out.', 'Sit down between your heels. Knees follow your toes.', 'Keep your chest up and drive through the whole foot.'],
  'Shoulder press': ['Brace your core and do not arch your back.', 'Press straight up until your arms are locked.', 'Lower to chin height with control.'],
  'Bicep curl': ['Elbows stay at your sides.', 'Curl up, squeeze, then lower slowly.', 'No swinging from the hips.'],
  'Hammer curl': ['Thumbs up the whole time.', 'Elbows stay still at your sides.', 'Lower slowly over two seconds.'],
  'Face pull': ['Set the rope at face height.', 'Pull to your forehead with elbows high.', 'Pause and squeeze the back of your shoulders.'],
  Plank: ['Elbows under your shoulders.', 'Squeeze your glutes. Body in one straight line.', 'Breathe slowly. Stop when your hips sag.'],
};

const GEAR_TIPS: Record<string, string[]> = {
  Barbell: ['Set your feet and brace before each rep.', 'Keep the bar path close to your body.', 'Lower with control. Do not bounce.'],
  Dumbbell: ['Pick a weight you can control for every rep.', 'Move both sides at the same speed.', 'Lower slowly. Do not drop the weights.'],
  Machine: ['Set the seat so the joint lines up with the pivot.', 'Move through the full range.', 'Let the weight down slowly. Do not let the stack slam.'],
  Cable: ['Stand stable with a soft bend in your knees.', 'Keep tension on the cable the whole set.', 'Return slowly to the start.'],
  'Body weight': ['Move slowly and stay in control.', 'Keep your core tight the whole time.', 'Stop the set when your form breaks.'],
};

export const LIBRARY: Exercise[] = MUSCLES.flatMap((muscle) =>
  LIST[muscle].map(([name, gear]) => ({ name, muscle, gear, tips: TIPS[name] ?? GEAR_TIPS[gear] ?? GEAR_TIPS['Body weight'] })),
);

export const byName = (name: string) => LIBRARY.find((e) => e.name === name);

/** What a muscle group works, shown under the exercise title. */
export const TARGETS: Record<Muscle, string> = { Back: 'Back and biceps', Chest: 'Chest, shoulders and triceps', Legs: 'Legs and glutes', Arms: 'Biceps and triceps', Core: 'Core' };

export const videoUrl = (name: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} proper form`)}`;
