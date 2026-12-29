-- Rutvik's 2027 Command Center — Clean Idempotent Seed Data
-- Zero fake daily completions: water, protein, tasks & habits start clean.
-- Split: Mon/Wed/Fri Push | Tue/Thu/Sat Pull + Legs | Sun Rest (Society Gym)
-- Exact Primary (1) & Secondary (0.45) muscle weights.

INSERT OR IGNORE INTO settings (
  id, name, current_weight_kg, height_label, height_cm, body_fat_pct,
  fitness_goal, unit_system, water_target_ml, protein_target_g,
  rollover_unskippables, aurora_intensity, passcode_hash
) VALUES (
  1, 'Rutvik', 54.2, '5''8"', 173, 9.0,
  'Lean Bulk — Build muscle & bigger chest while staying lean',
  'metric', 2500, 100, 1, 90, NULL
);

INSERT OR IGNORE INTO habits (id, title, category, is_unskippable, sort_order, active) VALUES
  ('hab-c-prog', 'C programming practice', 'skill', 1, 1, 1),
  ('hab-coding', 'Daily coding', 'skill', 1, 2, 1),
  ('hab-read', 'Read 20 pages', 'mind', 1, 3, 1),
  ('hab-protein', 'Hit 100g protein', 'fitness', 0, 4, 1),
  ('hab-sleep', 'Lights out by 11:30 PM', 'recovery', 0, 5, 1),
  ('hab-plan', 'Plan tomorrow', 'discipline', 0, 6, 1);

INSERT OR IGNORE INTO goals (id, title, why_text, target_number, current_number, unit_label, linked_habit_id, aim_month, aim_year, sort_order) VALUES
  ('goal-finance', 'Financial Freedom', 'Build high-leverage income skills early in college so I have options, independence, and zero money stress.', 4, 0, 'milestones', NULL, 12, 2027, 1),
  ('goal-akela', 'Akela Kafi — Unshakeable Discipline', 'Become completely self-reliant. Show up every single day even when motivation is zero.', 300, 0, 'days', 'hab-c-prog', 12, 2027, 2),
  ('goal-sgpa', '9.0+ SGPA / CGPA in College', 'Stay ahead of coursework, crush labs, and build strong CS fundamentals without last-minute panic.', 9, 0, 'SGPA', NULL, 6, 2027, 3),
  ('goal-ai', 'Master Claude & AI Automation', 'Turn ideas into real shipped apps and automations faster than anyone in my batch.', 5, 0, 'tools', 'hab-coding', 10, 2027, 4),
  ('goal-bulk', 'Lean Bulk & Bigger Chest (54.2 → 60+ kg)', 'Build visible chest, lats, and shoulder mass on a lean frame while keeping abs crisp.', 60, 54.2, 'kg', 'hab-protein', 11, 2027, 5);

INSERT OR IGNORE INTO goal_steps (id, goal_id, title, completed, sort_order) VALUES
  ('gs-1', 'goal-finance', 'Build first client / freelance project', 0, 1),
  ('gs-2', 'goal-finance', 'Save first milestone', 0, 2),
  ('gs-3', 'goal-finance', 'Ship an automation tool / SaaS', 0, 3),
  ('gs-4', 'goal-finance', 'Track monthly income & savings', 0, 4),
  ('gs-5', 'goal-akela', 'Complete 30 consecutive unskippable days', 0, 1),
  ('gs-6', 'goal-akela', 'Complete 100-day discipline streak', 0, 2),
  ('gs-7', 'goal-akela', 'Hit 300 unskippable days in 2027', 0, 3),
  ('gs-8', 'goal-sgpa', 'Never miss C labs', 0, 1),
  ('gs-9', 'goal-sgpa', 'Weekly revision every Sunday', 0, 2),
  ('gs-10', 'goal-sgpa', 'Complete assignments 2 days early', 0, 3),
  ('gs-11', 'goal-sgpa', 'Ace mid-sems & finals', 0, 4),
  ('gs-12', 'goal-ai', 'Build 5 Claude-powered tools', 0, 1),
  ('gs-13', 'goal-ai', 'Master CLI / IDE workflows', 0, 2),
  ('gs-14', 'goal-ai', 'Document reusable prompts & automations', 0, 3),
  ('gs-15', 'goal-bulk', 'Hit 100g protein daily', 0, 1),
  ('gs-16', 'goal-bulk', 'Log 6 gym sessions / week (Push / Pull + Legs)', 0, 2),
  ('gs-17', 'goal-bulk', 'Track progressive overload monthly', 0, 3),
  ('gs-18', 'goal-bulk', 'Reach 57 kg milestone', 0, 4),
  ('gs-19', 'goal-bulk', 'Reach 60+ kg milestone', 0, 5);

INSERT OR IGNORE INTO workout_days (id, day_of_week, name, subtitle, is_rest, sort_order) VALUES
  ('wd-mon', 1, 'Push', 'Chest, Shoulders, Triceps', 0, 1),
  ('wd-tue', 2, 'Pull + Legs', 'Back, Biceps, Legs', 0, 2),
  ('wd-wed', 3, 'Push', 'Chest, Shoulders, Triceps', 0, 3),
  ('wd-thu', 4, 'Pull + Legs', 'Back, Biceps, Legs', 0, 4),
  ('wd-fri', 5, 'Push', 'Chest, Shoulders, Triceps', 0, 5),
  ('wd-sat', 6, 'Pull + Legs', 'Back, Biceps, Legs', 0, 6),
  ('wd-sun', 0, 'Rest & Weekly Review', 'Recovery, weigh-in & planning', 1, 7);

INSERT OR IGNORE INTO workout_exercises (id, workout_day_id, name, aliases_json, equipment, muscle_groups_json, target_sets, target_reps, default_weight_kg, rest_seconds, is_bodyweight, sort_order, notes) VALUES
  ('ex-mon-1', 'wd-mon', 'Dumbbell Flat Press', '["db press","flat press","dumbbell press","db flat press","chest press"]', 'Dumbbells', '{"chest":1,"triceps":0.45,"front_delts":0.45}', 4, '8-12', 14, 120, 0, 1, ''),
  ('ex-mon-2', 'wd-mon', 'Incline Dumbbell Press', '["incline press","incline db press","incline dumbbell"]', 'Dumbbells', '{"upper_chest":1,"front_delts":0.45,"triceps":0.45}', 3, '10-12', 12, 120, 0, 2, 'Upper chest focus'),
  ('ex-mon-3', 'wd-mon', 'Push-ups', '["pushups","push up","push-ups"]', 'Bodyweight', '{"chest":1,"triceps":0.45,"front_delts":0.45,"abs":0.45}', 3, 'AMRAP', 0, 120, 1, 3, ''),
  ('ex-mon-4', 'wd-mon', 'Dumbbell Lateral Raise', '["lateral raise","lat raise","side raise","db lateral"]', 'Dumbbells', '{"side_delts":1,"upper_traps":0.45}', 3, '12-15', 6, 90, 0, 4, ''),
  ('ex-mon-5', 'wd-mon', 'Cable Triceps Pushdown', '["tricep pushdown","pushdown","cable pushdown","triceps"]', 'Cable Machine', '{"triceps":1}', 3, '12-15', 15, 90, 0, 5, ''),

  ('ex-tue-1', 'wd-tue', 'Pull-ups', '["pullup","pull up","pull-ups","pullups"]', 'Pull-up Bar', '{"lats":1,"upper_back":1,"biceps":0.45,"forearms":0.45}', 3, 'AMRAP', 0, 120, 1, 1, 'Full dead hang'),
  ('ex-tue-2', 'wd-tue', 'Lat Pulldown (Wide Grip)', '["lat pulldown","wide pulldown","pulldown"]', 'Lat Pulldown', '{"lats":1,"biceps":0.45,"upper_back":0.45}', 4, '10-12', 35, 120, 0, 2, ''),
  ('ex-tue-3', 'wd-tue', 'Single-Arm Dumbbell Row', '["db row","one arm row","dumbbell row","single arm row"]', 'Dumbbells', '{"lats":1,"upper_back":1,"biceps":0.45,"rear_delts":0.45}', 3, '10-12', 14, 90, 0, 3, 'Each arm'),
  ('ex-tue-4', 'wd-tue', 'Dumbbell Hammer Curl', '["hammer curl","hammer","db hammer"]', 'Dumbbells', '{"biceps":1,"brachialis":1,"forearms":0.45}', 3, '10-12', 8, 90, 0, 4, ''),
  ('ex-tue-5', 'wd-tue', 'Dumbbell Bicep Curl', '["bicep curl","curl","db curl"]', 'Dumbbells', '{"biceps":1}', 2, '12-15', 8, 90, 0, 5, ''),
  ('ex-tue-6', 'wd-tue', 'Dumbbell Goblet Squat', '["goblet squat","squat","db squat"]', 'Dumbbells', '{"quads":1,"glutes":1,"abs":0.45}', 3, '10-12', 18, 120, 0, 6, ''),
  ('ex-tue-7', 'wd-tue', 'Dumbbell Romanian Deadlift (RDL)', '["rdl","db rdl","romanian deadlift"]', 'Dumbbells', '{"hamstrings":1,"glutes":1,"lower_back":0.45}', 3, '10-12', 16, 120, 0, 7, ''),
  ('ex-tue-8', 'wd-tue', 'Standing Dumbbell Calf Raise', '["calf raise","calves","db calf"]', 'Dumbbells', '{"calves":1}', 3, '15-20', 14, 60, 0, 8, ''),

  ('ex-wed-1', 'wd-wed', 'Dumbbell Flat Press', '["db press","flat press","dumbbell press","db flat press","chest press"]', 'Dumbbells', '{"chest":1,"triceps":0.45,"front_delts":0.45}', 4, '8-12', 14, 120, 0, 1, ''),
  ('ex-wed-2', 'wd-wed', 'Incline Dumbbell Press', '["incline press","incline db press","incline dumbbell"]', 'Dumbbells', '{"upper_chest":1,"front_delts":0.45,"triceps":0.45}', 3, '10-12', 12, 120, 0, 2, 'Upper chest focus'),
  ('ex-wed-3', 'wd-wed', 'Push-ups', '["pushups","push up","push-ups"]', 'Bodyweight', '{"chest":1,"triceps":0.45,"front_delts":0.45,"abs":0.45}', 3, 'AMRAP', 0, 120, 1, 3, ''),
  ('ex-wed-4', 'wd-wed', 'Dumbbell Lateral Raise', '["lateral raise","lat raise","side raise","db lateral"]', 'Dumbbells', '{"side_delts":1,"upper_traps":0.45}', 3, '12-15', 6, 90, 0, 4, ''),
  ('ex-wed-5', 'wd-wed', 'Cable Triceps Pushdown', '["tricep pushdown","pushdown","cable pushdown","triceps"]', 'Cable Machine', '{"triceps":1}', 3, '12-15', 15, 90, 0, 5, ''),

  ('ex-thu-1', 'wd-thu', 'Pull-ups', '["pullup","pull up","pull-ups","pullups"]', 'Pull-up Bar', '{"lats":1,"upper_back":1,"biceps":0.45,"forearms":0.45}', 3, 'AMRAP', 0, 120, 1, 1, 'Full dead hang'),
  ('ex-thu-2', 'wd-thu', 'Lat Pulldown (Wide Grip)', '["lat pulldown","wide pulldown","pulldown"]', 'Lat Pulldown', '{"lats":1,"biceps":0.45,"upper_back":0.45}', 4, '10-12', 35, 120, 0, 2, ''),
  ('ex-thu-3', 'wd-thu', 'Single-Arm Dumbbell Row', '["db row","one arm row","dumbbell row","single arm row"]', 'Dumbbells', '{"lats":1,"upper_back":1,"biceps":0.45,"rear_delts":0.45}', 3, '10-12', 14, 90, 0, 3, 'Each arm'),
  ('ex-thu-4', 'wd-thu', 'Dumbbell Hammer Curl', '["hammer curl","hammer","db hammer"]', 'Dumbbells', '{"biceps":1,"brachialis":1,"forearms":0.45}', 3, '10-12', 8, 90, 0, 4, ''),
  ('ex-thu-5', 'wd-thu', 'Dumbbell Bicep Curl', '["bicep curl","curl","db curl"]', 'Dumbbells', '{"biceps":1}', 2, '12-15', 8, 90, 0, 5, ''),
  ('ex-thu-6', 'wd-thu', 'Dumbbell Goblet Squat', '["goblet squat","squat","db squat"]', 'Dumbbells', '{"quads":1,"glutes":1,"abs":0.45}', 3, '10-12', 18, 120, 0, 6, ''),
  ('ex-thu-7', 'wd-thu', 'Dumbbell Romanian Deadlift (RDL)', '["rdl","db rdl","romanian deadlift"]', 'Dumbbells', '{"hamstrings":1,"glutes":1,"lower_back":0.45}', 3, '10-12', 16, 120, 0, 7, ''),
  ('ex-thu-8', 'wd-thu', 'Standing Dumbbell Calf Raise', '["calf raise","calves","db calf"]', 'Dumbbells', '{"calves":1}', 3, '15-20', 14, 60, 0, 8, ''),

  ('ex-fri-1', 'wd-fri', 'Dumbbell Flat Press', '["db press","flat press","dumbbell press","db flat press","chest press"]', 'Dumbbells', '{"chest":1,"triceps":0.45,"front_delts":0.45}', 4, '8-12', 14, 120, 0, 1, ''),
  ('ex-fri-2', 'wd-fri', 'Incline Dumbbell Press', '["incline press","incline db press","incline dumbbell"]', 'Dumbbells', '{"upper_chest":1,"front_delts":0.45,"triceps":0.45}', 3, '10-12', 12, 120, 0, 2, 'Upper chest focus'),
  ('ex-fri-3', 'wd-fri', 'Push-ups', '["pushups","push up","push-ups"]', 'Bodyweight', '{"chest":1,"triceps":0.45,"front_delts":0.45,"abs":0.45}', 3, 'AMRAP', 0, 120, 1, 3, ''),
  ('ex-fri-4', 'wd-fri', 'Dumbbell Lateral Raise', '["lateral raise","lat raise","side raise","db lateral"]', 'Dumbbells', '{"side_delts":1,"upper_traps":0.45}', 3, '12-15', 6, 90, 0, 4, ''),
  ('ex-fri-5', 'wd-fri', 'Cable Triceps Pushdown', '["tricep pushdown","pushdown","cable pushdown","triceps"]', 'Cable Machine', '{"triceps":1}', 3, '12-15', 15, 90, 0, 5, ''),

  ('ex-sat-1', 'wd-sat', 'Pull-ups', '["pullup","pull up","pull-ups","pullups"]', 'Pull-up Bar', '{"lats":1,"upper_back":1,"biceps":0.45,"forearms":0.45}', 3, 'AMRAP', 0, 120, 1, 1, 'Full dead hang'),
  ('ex-sat-2', 'wd-sat', 'Lat Pulldown (Wide Grip)', '["lat pulldown","wide pulldown","pulldown"]', 'Lat Pulldown', '{"lats":1,"biceps":0.45,"upper_back":0.45}', 4, '10-12', 35, 120, 0, 2, ''),
  ('ex-sat-3', 'wd-sat', 'Single-Arm Dumbbell Row', '["db row","one arm row","dumbbell row","single arm row"]', 'Dumbbells', '{"lats":1,"upper_back":1,"biceps":0.45,"rear_delts":0.45}', 3, '10-12', 14, 90, 0, 3, 'Each arm'),
  ('ex-sat-4', 'wd-sat', 'Dumbbell Hammer Curl', '["hammer curl","hammer","db hammer"]', 'Dumbbells', '{"biceps":1,"brachialis":1,"forearms":0.45}', 3, '10-12', 8, 90, 0, 4, ''),
  ('ex-sat-5', 'wd-sat', 'Dumbbell Bicep Curl', '["bicep curl","curl","db curl"]', 'Dumbbells', '{"biceps":1}', 2, '12-15', 8, 90, 0, 5, ''),
  ('ex-sat-6', 'wd-sat', 'Dumbbell Goblet Squat', '["goblet squat","squat","db squat"]', 'Dumbbells', '{"quads":1,"glutes":1,"abs":0.45}', 3, '10-12', 18, 120, 0, 6, ''),
  ('ex-sat-7', 'wd-sat', 'Dumbbell Romanian Deadlift (RDL)', '["rdl","db rdl","romanian deadlift"]', 'Dumbbells', '{"hamstrings":1,"glutes":1,"lower_back":0.45}', 3, '10-12', 16, 120, 0, 7, ''),
  ('ex-sat-8', 'wd-sat', 'Standing Dumbbell Calf Raise', '["calf raise","calves","db calf"]', 'Dumbbells', '{"calves":1}', 3, '15-20', 14, 60, 0, 8, '');

INSERT OR IGNORE INTO weight_logs (id, date, weight_kg, body_fat_pct, notes) VALUES
  ('wt-baseline', '2026-12-29', 54.2, 9.0, 'Starting baseline');
