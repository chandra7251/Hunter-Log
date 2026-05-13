// ─────────────────────────────────────────────────────────────────────────────
// Each table as a separate string.
// Execute one-by-one: multi-statement execute() can silently fail on Android
// with @capacitor-community/sqlite v8.
// ─────────────────────────────────────────────────────────────────────────────
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    equipment TEXT NOT NULL,
    is_custom INTEGER DEFAULT 0,
    pr_weight REAL DEFAULT 0,
    pr_reps INTEGER DEFAULT 0,
    last_weight REAL DEFAULT 0,
    last_reps INTEGER DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS pr_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    exercise_id INTEGER NOT NULL,
    exercise_name TEXT NOT NULL,
    weight REAL NOT NULL,
    reps INTEGER NOT NULL,
    achieved_at TEXT NOT NULL,
    FOREIGN KEY(exercise_id) REFERENCES exercises(id)
  )`,
  `CREATE TABLE IF NOT EXISTS user_achievements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    achievement_id TEXT NOT NULL UNIQUE,
    unlocked_at TEXT NOT NULL,
    seen INTEGER DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS workout_templates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS template_exercises (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER NOT NULL,
    exercise_id INTEGER NOT NULL,
    FOREIGN KEY(template_id) REFERENCES workout_templates(id),
    FOREIGN KEY(exercise_id) REFERENCES exercises(id)
  )`,
  `CREATE TABLE IF NOT EXISTS workout_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT,
    total_volume REAL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS set_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER,
    exercise_id INTEGER NOT NULL,
    set_index INTEGER NOT NULL,
    weight REAL NOT NULL,
    reps INTEGER NOT NULL,
    is_completed INTEGER DEFAULT 0,
    logged_at TEXT,
    FOREIGN KEY(exercise_id) REFERENCES exercises(id)
  )`,
  `CREATE TABLE IF NOT EXISTS body_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    weight REAL NOT NULL,
    note TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS user_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT
  )`,
];

// Legacy compat — still exported so any code referencing APP_SCHEMA compiles
export const APP_SCHEMA = SCHEMA_STATEMENTS.join(';\n') + ';';

export const INITIAL_EXERCISES = [
  // Chest
  { name: 'Bench Press (Barbell)', category: 'Chest', equipment: 'Barbell' },
  { name: 'Incline Bench Press (Barbell)', category: 'Chest', equipment: 'Barbell' },
  { name: 'Decline Bench Press (Barbell)', category: 'Chest', equipment: 'Barbell' },
  { name: 'Bench Press (Dumbbell)', category: 'Chest', equipment: 'Dumbbell' },
  { name: 'Incline Bench Press (Dumbbell)', category: 'Chest', equipment: 'Dumbbell' },
  { name: 'Decline Bench Press (Dumbbell)', category: 'Chest', equipment: 'Dumbbell' },
  { name: 'Chest Fly (Dumbbell)', category: 'Chest', equipment: 'Dumbbell' },
  { name: 'Incline Chest Fly (Dumbbell)', category: 'Chest', equipment: 'Dumbbell' },
  { name: 'Pec Deck Fly', category: 'Chest', equipment: 'Machine' },
  { name: 'Cable Crossover', category: 'Chest', equipment: 'Cable' },
  { name: 'Low to High Cable Fly', category: 'Chest', equipment: 'Cable' },
  { name: 'High to Low Cable Fly', category: 'Chest', equipment: 'Cable' },
  { name: 'Chest Press', category: 'Chest', equipment: 'Machine' },
  { name: 'Incline Chest Press', category: 'Chest', equipment: 'Machine' },
  { name: 'Push Up', category: 'Chest', equipment: 'Bodyweight' },
  { name: 'Weighted Push Up', category: 'Chest', equipment: 'Bodyweight' },
  { name: 'Dips', category: 'Chest', equipment: 'Bodyweight' },
  { name: 'Weighted Dips', category: 'Chest', equipment: 'Bodyweight' },
  { name: 'Pullover (Dumbbell)', category: 'Chest', equipment: 'Dumbbell' },
  { name: 'Smith Machine Bench Press', category: 'Chest', equipment: 'Machine' },
  // Back
  { name: 'Pull Up', category: 'Back', equipment: 'Bodyweight' },
  { name: 'Weighted Pull Up', category: 'Back', equipment: 'Bodyweight' },
  { name: 'Chin Up', category: 'Back', equipment: 'Bodyweight' },
  { name: 'Weighted Chin Up', category: 'Back', equipment: 'Bodyweight' },
  { name: 'Lat Pulldown', category: 'Back', equipment: 'Cable' },
  { name: 'Close Grip Lat Pulldown', category: 'Back', equipment: 'Cable' },
  { name: 'Straight Arm Lat Pulldown', category: 'Back', equipment: 'Cable' },
  { name: 'Barbell Row', category: 'Back', equipment: 'Barbell' },
  { name: 'Pendlay Row', category: 'Back', equipment: 'Barbell' },
  { name: 'T-Bar Row', category: 'Back', equipment: 'Barbell' },
  { name: 'Dumbbell Row', category: 'Back', equipment: 'Dumbbell' },
  { name: 'Seated Cable Row', category: 'Back', equipment: 'Cable' },
  { name: 'Meadows Row', category: 'Back', equipment: 'Barbell' },
  { name: 'Chest Supported Row', category: 'Back', equipment: 'Machine' },
  { name: 'Machine Row', category: 'Back', equipment: 'Machine' },
  { name: 'Rack Pull', category: 'Back', equipment: 'Barbell' },
  { name: 'Good Morning', category: 'Back', equipment: 'Barbell' },
  { name: 'Back Extension', category: 'Back', equipment: 'Bodyweight' },
  { name: 'Shrugs (Barbell)', category: 'Back', equipment: 'Barbell' },
  { name: 'Shrugs (Dumbbell)', category: 'Back', equipment: 'Dumbbell' },
  // Legs
  { name: 'Squat (Barbell)', category: 'Legs', equipment: 'Barbell' },
  { name: 'Front Squat (Barbell)', category: 'Legs', equipment: 'Barbell' },
  { name: 'Hack Squat', category: 'Legs', equipment: 'Machine' },
  { name: 'Goblet Squat', category: 'Legs', equipment: 'Dumbbell' },
  { name: 'Leg Press', category: 'Legs', equipment: 'Machine' },
  { name: 'Bulgarian Split Squat', category: 'Legs', equipment: 'Dumbbell' },
  { name: 'Lunges (Dumbbell)', category: 'Legs', equipment: 'Dumbbell' },
  { name: 'Walking Lunges', category: 'Legs', equipment: 'Dumbbell' },
  { name: 'Romanian Deadlift (Barbell)', category: 'Legs', equipment: 'Barbell' },
  { name: 'Romanian Deadlift (Dumbbell)', category: 'Legs', equipment: 'Dumbbell' },
  { name: 'Deadlift (Barbell)', category: 'Legs', equipment: 'Barbell' },
  { name: 'Sumo Deadlift (Barbell)', category: 'Legs', equipment: 'Barbell' },
  { name: 'Leg Extension', category: 'Legs', equipment: 'Machine' },
  { name: 'Lying Leg Curl', category: 'Legs', equipment: 'Machine' },
  { name: 'Seated Leg Curl', category: 'Legs', equipment: 'Machine' },
  { name: 'Hip Thrust (Barbell)', category: 'Legs', equipment: 'Barbell' },
  { name: 'Glute Bridge', category: 'Legs', equipment: 'Bodyweight' },
  { name: 'Calf Raise (Standing)', category: 'Legs', equipment: 'Machine' },
  { name: 'Calf Raise (Seated)', category: 'Legs', equipment: 'Machine' },
  { name: 'Leg Abduction', category: 'Legs', equipment: 'Machine' },
  // Shoulders
  { name: 'Overhead Press (Barbell)', category: 'Shoulders', equipment: 'Barbell' },
  { name: 'Overhead Press (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Arnold Press', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Shoulder Press', category: 'Shoulders', equipment: 'Machine' },
  { name: 'Lateral Raise (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Lateral Raise (Cable)', category: 'Shoulders', equipment: 'Cable' },
  { name: 'Lateral Raise', category: 'Shoulders', equipment: 'Machine' },
  { name: 'Front Raise (Dumbbell)', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Front Raise (Cable)', category: 'Shoulders', equipment: 'Cable' },
  { name: 'Upright Row (Barbell)', category: 'Shoulders', equipment: 'Barbell' },
  { name: 'Upright Row (Cable)', category: 'Shoulders', equipment: 'Cable' },
  { name: 'Face Pull', category: 'Shoulders', equipment: 'Cable' },
  { name: 'Reverse Pec Deck', category: 'Shoulders', equipment: 'Machine' },
  { name: 'Rear Delt Fly', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Rear Delt Row', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Push Press', category: 'Shoulders', equipment: 'Barbell' },
  { name: 'Behind the Neck Press', category: 'Shoulders', equipment: 'Barbell' },
  { name: 'Egyptian Lateral Raise', category: 'Shoulders', equipment: 'Cable' },
  { name: 'Y-Raise', category: 'Shoulders', equipment: 'Dumbbell' },
  { name: 'Shrugs (Cable)', category: 'Shoulders', equipment: 'Cable' },
  // Arms
  { name: 'Bicep Curl (Dumbbell)', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Barbell Curl', category: 'Arms', equipment: 'Barbell' },
  { name: 'EZ Bar Curl', category: 'Arms', equipment: 'Barbell' },
  { name: 'Hammer Curl', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Preacher Curl', category: 'Arms', equipment: 'Machine' },
  { name: 'Cable Curl', category: 'Arms', equipment: 'Cable' },
  { name: 'Incline Dumbbell Curl', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Spider Curl', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Reverse Curl', category: 'Arms', equipment: 'Barbell' },
  { name: 'Concentration Curl', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Tricep Pushdown', category: 'Arms', equipment: 'Cable' },
  { name: 'Overhead Tricep Extension (Cable)', category: 'Arms', equipment: 'Cable' },
  { name: 'Overhead Tricep Extension (Dumbbell)', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Skullcrusher (EZ Bar)', category: 'Arms', equipment: 'Barbell' },
  { name: 'Close Grip Bench Press', category: 'Arms', equipment: 'Barbell' },
  { name: 'Tricep Kickback', category: 'Arms', equipment: 'Dumbbell' },
  { name: 'Tricep Dip', category: 'Arms', equipment: 'Machine' },
  { name: 'Wrist Curl', category: 'Arms', equipment: 'Barbell' },
  { name: 'Reverse Wrist Curl', category: 'Arms', equipment: 'Barbell' },
  { name: 'JM Press', category: 'Arms', equipment: 'Barbell' },
  // Core
  { name: 'Crunch', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Bicycle Crunch', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Reverse Crunch', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Decline Crunch', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Plank', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Side Plank', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Russian Twist', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Hanging Leg Raise', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Hanging Knee Raise', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Captains Chair Leg Raise', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Cable Crunch', category: 'Core', equipment: 'Cable' },
  { name: 'Ab Wheel Rollout', category: 'Core', equipment: 'Bodyweight' },
  { name: 'V-Ups', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Dead Bug', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Bird Dog', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Flutter Kicks', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Mountain Climbers', category: 'Core', equipment: 'Bodyweight' },
  { name: 'Pallof Press', category: 'Core', equipment: 'Cable' },
  { name: 'Woodchopper', category: 'Core', equipment: 'Cable' },
  { name: 'Sit-Up', category: 'Core', equipment: 'Bodyweight' },
];

// ─────────────────────────────────────────────────────────────────────────────
// Seed as executeSet format: parameterised INSERT per exercise.
// Much more reliable on Android than one giant multi-value INSERT string.
// ─────────────────────────────────────────────────────────────────────────────
export const SEED_EXERCISES_SET = INITIAL_EXERCISES.map(e => ({
  statement: `INSERT INTO exercises (name, category, equipment, is_custom) VALUES (?, ?, ?, 0)`,
  values: [e.name, e.category, e.equipment],
}));


