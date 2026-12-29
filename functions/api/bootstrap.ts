import { type Env, jsonResponse, requireDb, safeJsonParse, toBool, todayIso } from './utils';

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const url = new URL(request.url);
  const currentDate = url.searchParams.get('date') || todayIso();

  // Read settings
  let settingsRow = await db.prepare('SELECT * FROM settings WHERE id = 1').first<Record<string, unknown>>();
  if (!settingsRow) {
    await db
      .prepare("INSERT OR IGNORE INTO settings (id, name) VALUES (1, 'Rutvik')")
      .run();
    settingsRow = await db.prepare('SELECT * FROM settings WHERE id = 1').first<Record<string, unknown>>();
  }

  // Automatic rollover of incomplete non-recurring unskippable tasks from earlier dates
  if (settingsRow && toBool(settingsRow.rollover_unskippables)) {
    await db
      .prepare(
        `UPDATE tasks
         SET original_date = COALESCE(original_date, date),
             date = ?,
             is_carried_over = 1,
             updated_at = datetime('now')
         WHERE is_unskippable = 1 AND completed = 0 AND date < ? AND recurrence_key IS NULL`
      )
      .bind(currentDate, currentDate)
      .run();
  }

  // Ensure the 4 daily recurring unskippable tasks exist cleanly as unchecked for currentDate
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO tasks (id, title, date, time, duration_min, completed, is_unskippable, is_carried_over, recurrence_key, sort_order) VALUES (?, 'Practice C Programming', ?, '19:00', 60, 0, 1, 0, 'daily-c', 1)`).bind(`tsk-${currentDate}-daily-c`, currentDate),
    db.prepare(`INSERT OR IGNORE INTO tasks (id, title, date, time, duration_min, completed, is_unskippable, is_carried_over, recurrence_key, sort_order) VALUES (?, 'Daily Coding', ?, '20:30', 60, 0, 1, 0, 'daily-code', 2)`).bind(`tsk-${currentDate}-daily-code`, currentDate),
    db.prepare(`INSERT OR IGNORE INTO tasks (id, title, date, time, duration_min, completed, is_unskippable, is_carried_over, recurrence_key, sort_order) VALUES (?, 'Read a Book (20 pages)', ?, '22:30', 30, 0, 1, 0, 'daily-read', 3)`).bind(`tsk-${currentDate}-daily-read`, currentDate),
    db.prepare(`INSERT OR IGNORE INTO tasks (id, title, date, time, duration_min, completed, is_unskippable, is_carried_over, recurrence_key, sort_order) VALUES (?, 'College Study', ?, '16:30', 60, 0, 1, 0, 'daily-college', 4)`).bind(`tsk-${currentDate}-daily-college`, currentDate),
  ]);

  const [
    tasksRes,
    habitsRes,
    habitLogsRes,
    goalsRes,
    goalStepsRes,
    workoutDaysRes,
    workoutExercisesRes,
    workoutSessionsRes,
    workoutSetsRes,
    dailyMetricsRes,
    waterLogsRes,
    proteinLogsRes,
    weightLogsRes,
    focusRes,
    journalRes,
  ] = await db.batch([
    db.prepare("SELECT * FROM tasks ORDER BY date ASC, COALESCE(time, '99:99') ASC, sort_order ASC, created_at ASC"),
    db.prepare('SELECT * FROM habits WHERE active = 1 ORDER BY sort_order ASC, created_at ASC'),
    db.prepare('SELECT * FROM habit_logs ORDER BY date DESC'),
    db.prepare('SELECT * FROM goals ORDER BY sort_order ASC, created_at ASC'),
    db.prepare('SELECT * FROM goal_steps ORDER BY sort_order ASC, created_at ASC'),
    db.prepare('SELECT * FROM workout_days ORDER BY sort_order ASC'),
    db.prepare('SELECT * FROM workout_exercises ORDER BY sort_order ASC'),
    db.prepare('SELECT * FROM workout_sessions ORDER BY date DESC, started_at DESC LIMIT 120'),
    db.prepare('SELECT * FROM workout_sets ORDER BY date DESC, set_number ASC LIMIT 2000'),
    db.prepare('SELECT * FROM daily_metrics ORDER BY date DESC LIMIT 180'),
    db.prepare('SELECT * FROM water_logs ORDER BY created_at DESC LIMIT 300'),
    db.prepare('SELECT * FROM protein_logs ORDER BY created_at DESC LIMIT 300'),
    db.prepare('SELECT * FROM weight_logs ORDER BY date ASC'),
    db.prepare('SELECT * FROM focus_sessions ORDER BY completed_at DESC LIMIT 200'),
    db.prepare('SELECT * FROM journal_entries ORDER BY date DESC LIMIT 180'),
  ]);

  const settings = {
    name: String(settingsRow?.name ?? 'Rutvik'),
    currentWeightKg: Number(settingsRow?.current_weight_kg ?? 54.2),
    heightLabel: String(settingsRow?.height_label ?? `5'8"`),
    heightCm: Number(settingsRow?.height_cm ?? 173),
    bodyFatPct: Number(settingsRow?.body_fat_pct ?? 9.0),
    fitnessGoal: String(settingsRow?.fitness_goal ?? 'Lean Bulk — Build muscle & bigger chest while staying lean'),
    unitSystem: (settingsRow?.unit_system === 'imperial' ? 'imperial' : 'metric') as 'metric' | 'imperial',
    waterTargetMl: Number(settingsRow?.water_target_ml ?? 2500),
    calorieGoal: Number(settingsRow?.calorie_goal ?? 2500),
    proteinTargetG: Number(settingsRow?.protein_target_g ?? 100),
    rolloverUnskippables: toBool(settingsRow?.rollover_unskippables ?? 1),
    auroraIntensity: Number(settingsRow?.aurora_intensity ?? 75),
    hasPasscode: Boolean(settingsRow?.passcode_hash),
    passcodeHash: settingsRow?.passcode_hash ? String(settingsRow.passcode_hash) : null,
  };

  const rowsOf = (res: D1Result<unknown>): Record<string, unknown>[] =>
    (res.results || []) as Record<string, unknown>[];

  return jsonResponse({
    ok: true,
    mode: 'd1',
    settings,
    tasks: rowsOf(tasksRes).map((t) => ({
      id: t.id,
      title: t.title,
      date: t.date,
      time: t.time || null,
      durationMin: Number(t.duration_min ?? 30),
      completed: toBool(t.completed),
      completedAt: t.completed_at || null,
      isUnskippable: toBool(t.is_unskippable),
      isCarriedOver: toBool(t.is_carried_over),
      originalDate: t.original_date || null,
      recurrenceKey: t.recurrence_key || null,
      sortOrder: Number(t.sort_order ?? 0),
      notes: String(t.notes ?? ''),
    })),
    habits: rowsOf(habitsRes).map((h) => ({
      id: h.id,
      title: h.title,
      category: String(h.category ?? 'discipline'),
      isUnskippable: toBool(h.is_unskippable),
      sortOrder: Number(h.sort_order ?? 0),
      active: toBool(h.active ?? 1),
    })),
    habitLogs: rowsOf(habitLogsRes).map((hl) => ({
      id: hl.id,
      habitId: hl.habit_id,
      date: hl.date,
      completed: toBool(hl.completed),
    })),
    goals: rowsOf(goalsRes).map((g) => ({
      id: g.id,
      title: g.title,
      whyText: String(g.why_text ?? ''),
      targetNumber: g.target_number === null ? null : Number(g.target_number),
      currentNumber: Number(g.current_number ?? 0),
      unitLabel: g.unit_label ? String(g.unit_label) : '',
      linkedHabitId: g.linked_habit_id ? String(g.linked_habit_id) : null,
      aimMonth: Number(g.aim_month ?? 12),
      aimYear: Number(g.aim_year ?? 2027),
      sortOrder: Number(g.sort_order ?? 0),
    })),
    goalSteps: rowsOf(goalStepsRes).map((gs) => ({
      id: gs.id,
      goalId: gs.goal_id,
      title: gs.title,
      completed: toBool(gs.completed),
      sortOrder: Number(gs.sort_order ?? 0),
    })),
    workoutDays: rowsOf(workoutDaysRes).map((wd) => ({
      id: wd.id,
      dayOfWeek: Number(wd.day_of_week),
      name: wd.name,
      subtitle: String(wd.subtitle ?? ''),
      isRest: toBool(wd.is_rest),
      sortOrder: Number(wd.sort_order ?? 0),
    })),
    workoutExercises: rowsOf(workoutExercisesRes).map((ex) => ({
      id: ex.id,
      workoutDayId: ex.workout_day_id,
      name: ex.name,
      aliases: safeJsonParse<string[]>(String(ex.aliases_json ?? '[]'), []),
      equipment: String(ex.equipment ?? 'Dumbbells'),
      muscleGroups: safeJsonParse<Record<string, number>>(String(ex.muscle_groups_json ?? '{}'), {}),
      targetSets: Number(ex.target_sets ?? 3),
      targetReps: String(ex.target_reps ?? '10-12'),
      defaultWeightKg: Number(ex.default_weight_kg ?? 10),
      restSeconds: Number(ex.rest_seconds ?? 90),
      isBodyweight: toBool(ex.is_bodyweight),
      sortOrder: Number(ex.sort_order ?? 0),
      notes: String(ex.notes ?? ''),
    })),
    workoutSessions: rowsOf(workoutSessionsRes).map((ws) => ({
      id: ws.id,
      date: ws.date,
      workoutDayId: ws.workout_day_id || null,
      name: ws.name,
      notes: String(ws.notes ?? ''),
      completed: toBool(ws.completed),
      totalVolumeKg: Number(ws.total_volume_kg ?? 0),
      startedAt: ws.started_at,
      finishedAt: ws.finished_at || null,
    })),
    workoutSets: rowsOf(workoutSetsRes).map((s) => ({
      id: s.id,
      sessionId: s.session_id,
      exerciseId: s.exercise_id || null,
      exerciseName: s.exercise_name,
      date: s.date,
      setNumber: Number(s.set_number),
      weightKg: Number(s.weight_kg ?? 0),
      reps: Number(s.reps ?? 0),
      completed: toBool(s.completed),
      isPr: toBool(s.is_pr),
      muscleGroups: safeJsonParse<Record<string, number>>(String(s.muscle_groups_json ?? '{}'), {}),
      completedAt: s.completed_at || null,
    })),
    dailyMetrics: rowsOf(dailyMetricsRes).map((m) => ({
      date: m.date,
      waterMl: Number(m.water_ml ?? 0),
      calories: Number(m.calories ?? 0),
      proteinG: Number(m.protein_g ?? 0),
      weightKg: m.weight_kg === null ? null : Number(m.weight_kg),
      notes: String(m.notes ?? ''),
    })),
    waterLogs: rowsOf(waterLogsRes).map((wl) => ({
      id: wl.id,
      date: wl.date,
      amountMl: Number(wl.amount_ml),
      createdAt: wl.created_at,
    })),
    proteinLogs: rowsOf(proteinLogsRes).map((pl) => ({
      id: pl.id,
      date: pl.date,
      amountG: Number(pl.amount_g),
      label: String(pl.label ?? 'Quick add'),
      createdAt: pl.created_at,
    })),
    weightLogs: rowsOf(weightLogsRes).map((wt) => ({
      id: wt.id,
      date: wt.date,
      weightKg: Number(wt.weight_kg),
      bodyFatPct: wt.body_fat_pct === null ? null : Number(wt.body_fat_pct),
      notes: String(wt.notes ?? ''),
    })),
    focusSessions: rowsOf(focusRes).map((fs) => ({
      id: fs.id,
      date: fs.date,
      durationMin: Number(fs.duration_min),
      taskId: fs.task_id || null,
      taskTitle: fs.task_title || null,
      status: String(fs.status ?? 'completed'),
      completedAt: fs.completed_at,
    })),
    journalEntries: rowsOf(journalRes).map((j) => ({
      date: j.date,
      mood: Number(j.mood ?? 4),
      wentRight: String(j.went_right ?? ''),
      avoidOrFix: String(j.avoid_or_fix ?? ''),
      tomorrowFocus: String(j.tomorrow_focus ?? ''),
      updatedAt: j.updated_at,
    })),
  });
};
