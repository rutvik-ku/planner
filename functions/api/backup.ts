import { type Env, errorResponse, fromBool, jsonResponse, requireDb } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!payload || !payload.settings) return errorResponse('Invalid backup payload');

  const s = payload.settings as Record<string, unknown>;
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM goal_steps'),
    db.prepare('DELETE FROM goals'),
    db.prepare('DELETE FROM habit_logs'),
    db.prepare('DELETE FROM habits'),
    db.prepare('DELETE FROM tasks'),
    db.prepare('DELETE FROM workout_sets'),
    db.prepare('DELETE FROM workout_sessions'),
    db.prepare('DELETE FROM workout_exercises'),
    db.prepare('DELETE FROM workout_days'),
    db.prepare('DELETE FROM daily_metrics'),
    db.prepare('DELETE FROM water_logs'),
    db.prepare('DELETE FROM protein_logs'),
    db.prepare('DELETE FROM weight_logs'),
    db.prepare('DELETE FROM focus_sessions'),
    db.prepare('DELETE FROM journal_entries'),
    db
      .prepare(
        `UPDATE settings SET name=?, current_weight_kg=?, height_label=?, height_cm=?, body_fat_pct=?,
         fitness_goal=?, unit_system=?, water_target_ml=?, calorie_goal=?, protein_target_g=?, rollover_unskippables=?,
         aurora_intensity=?, passcode_hash=?, updated_at=datetime('now') WHERE id = 1`
      )
      .bind(
        String(s.name ?? 'Rutvik'),
        Number(s.currentWeightKg ?? 54.2),
        String(s.heightLabel ?? `5'8"`),
        Number(s.heightCm ?? 173),
        Number(s.bodyFatPct ?? 9),
        String(s.fitnessGoal ?? ''),
        s.unitSystem === 'imperial' ? 'imperial' : 'metric',
        Number(s.waterTargetMl ?? 2500),
        Number(s.calorieGoal ?? 2500),
        Number(s.proteinTargetG ?? 100),
        fromBool(s.rolloverUnskippables ?? true),
        Number(s.auroraIntensity ?? 75),
        s.passcodeHash ? String(s.passcodeHash) : null
      ),
  ];

  const arr = (k: string) => (Array.isArray(payload[k]) ? (payload[k] as Record<string, unknown>[]) : []);

  for (const h of arr('habits')) {
    stmts.push(
      db
        .prepare('INSERT INTO habits (id, title, category, is_unskippable, sort_order, active) VALUES (?,?,?,?,?,1)')
        .bind(h.id, h.title, h.category ?? 'discipline', fromBool(h.isUnskippable), Number(h.sortOrder ?? 0))
    );
  }
  for (const hl of arr('habitLogs')) {
    stmts.push(
      db
        .prepare('INSERT OR IGNORE INTO habit_logs (id, habit_id, date, completed) VALUES (?,?,?,?)')
        .bind(hl.id, hl.habitId, hl.date, fromBool(hl.completed ?? true))
    );
  }
  for (const t of arr('tasks')) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO tasks (id, title, date, time, duration_min, completed, completed_at, is_unskippable,
           is_carried_over, original_date, recurrence_key, sort_order, notes) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
        )
        .bind(
          t.id,
          t.title,
          t.date,
          t.time ?? null,
          Number(t.durationMin ?? 30),
          fromBool(t.completed),
          t.completedAt ?? null,
          fromBool(t.isUnskippable),
          fromBool(t.isCarriedOver),
          t.originalDate ?? null,
          t.recurrenceKey ?? null,
          Number(t.sortOrder ?? 0),
          String(t.notes ?? '')
        )
    );
  }
  for (const g of arr('goals')) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO goals (id, title, why_text, target_number, current_number, unit_label, linked_habit_id,
           aim_month, aim_year, sort_order) VALUES (?,?,?,?,?,?,?,?,?,?)`
        )
        .bind(
          g.id,
          g.title,
          String(g.whyText ?? ''),
          g.targetNumber ?? null,
          Number(g.currentNumber ?? 0),
          String(g.unitLabel ?? ''),
          g.linkedHabitId ?? null,
          Number(g.aimMonth ?? 12),
          Number(g.aimYear ?? 2027),
          Number(g.sortOrder ?? 0)
        )
    );
  }
  for (const gs of arr('goalSteps')) {
    stmts.push(
      db
        .prepare('INSERT INTO goal_steps (id, goal_id, title, completed, sort_order) VALUES (?,?,?,?,?)')
        .bind(gs.id, gs.goalId, gs.title, fromBool(gs.completed), Number(gs.sortOrder ?? 0))
    );
  }
  for (const wd of arr('workoutDays')) {
    stmts.push(
      db
        .prepare('INSERT INTO workout_days (id, day_of_week, name, subtitle, is_rest, sort_order) VALUES (?,?,?,?,?,?)')
        .bind(wd.id, Number(wd.dayOfWeek), wd.name, String(wd.subtitle ?? ''), fromBool(wd.isRest), Number(wd.sortOrder ?? 0))
    );
  }
  for (const ex of arr('workoutExercises')) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO workout_exercises (id, workout_day_id, name, aliases_json, equipment, muscle_groups_json,
           target_sets, target_reps, default_weight_kg, rest_seconds, is_bodyweight, sort_order, notes)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
        )
        .bind(
          ex.id,
          ex.workoutDayId,
          ex.name,
          JSON.stringify(ex.aliases ?? []),
          String(ex.equipment ?? 'Dumbbells'),
          JSON.stringify(ex.muscleGroups ?? {}),
          Number(ex.targetSets ?? 3),
          String(ex.targetReps ?? '10-12'),
          Number(ex.defaultWeightKg ?? 10),
          Number(ex.restSeconds ?? 90),
          fromBool(ex.isBodyweight),
          Number(ex.sortOrder ?? 0),
          String(ex.notes ?? '')
        )
    );
  }
  for (const ws of arr('workoutSessions')) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO workout_sessions (id, date, workout_day_id, name, notes, completed, total_volume_kg, started_at, finished_at)
           VALUES (?,?,?,?,?,?,?,?,?)`
        )
        .bind(
          ws.id,
          ws.date,
          ws.workoutDayId ?? null,
          ws.name,
          String(ws.notes ?? ''),
          fromBool(ws.completed),
          Number(ws.totalVolumeKg ?? 0),
          ws.startedAt ?? new Date().toISOString(),
          ws.finishedAt ?? null
        )
    );
  }
  for (const s of arr('workoutSets')) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO workout_sets (id, session_id, exercise_id, exercise_name, date, set_number, weight_kg, reps,
           completed, is_pr, muscle_groups_json, completed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
        )
        .bind(
          s.id,
          s.sessionId,
          s.exerciseId ?? null,
          s.exerciseName,
          s.date,
          Number(s.setNumber ?? 1),
          Number(s.weightKg ?? 0),
          Number(s.reps ?? 0),
          fromBool(s.completed),
          fromBool(s.isPr),
          JSON.stringify(s.muscleGroups ?? {}),
          s.completedAt ?? null
        )
    );
  }
  for (const dm of arr('dailyMetrics')) {
    stmts.push(
      db
        .prepare('INSERT INTO daily_metrics (date, water_ml, calories, protein_g, weight_kg, notes) VALUES (?,?,?,?,?,?)')
        .bind(
          dm.date,
          Number(dm.waterMl ?? 0),
          Number(dm.calories ?? 0),
          Number(dm.proteinG ?? 0),
          dm.weightKg ?? null,
          String(dm.notes ?? '')
        )
    );
  }
  for (const wl of arr('waterLogs')) {
    stmts.push(
      db
        .prepare('INSERT INTO water_logs (id, date, amount_ml, created_at) VALUES (?,?,?,?)')
        .bind(wl.id, wl.date, Number(wl.amountMl), wl.createdAt ?? new Date().toISOString())
    );
  }
  for (const pl of arr('proteinLogs')) {
    stmts.push(
      db
        .prepare('INSERT INTO protein_logs (id, date, amount_g, label, created_at) VALUES (?,?,?,?,?)')
        .bind(pl.id, pl.date, Number(pl.amountG), String(pl.label ?? 'Quick add'), pl.createdAt ?? new Date().toISOString())
    );
  }
  for (const wt of arr('weightLogs')) {
    stmts.push(
      db
        .prepare('INSERT INTO weight_logs (id, date, weight_kg, body_fat_pct, notes) VALUES (?,?,?,?,?)')
        .bind(wt.id, wt.date, Number(wt.weightKg), wt.bodyFatPct ?? null, String(wt.notes ?? ''))
    );
  }
  for (const fs of arr('focusSessions')) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO focus_sessions (id, date, duration_min, task_id, task_title, status, completed_at) VALUES (?,?,?,?,?,?,?)'
        )
        .bind(
          fs.id,
          fs.date,
          Number(fs.durationMin),
          fs.taskId ?? null,
          fs.taskTitle ?? null,
          String(fs.status ?? 'completed'),
          fs.completedAt ?? new Date().toISOString()
        )
    );
  }
  for (const j of arr('journalEntries')) {
    stmts.push(
      db
        .prepare(
          'INSERT INTO journal_entries (date, mood, went_right, avoid_or_fix, tomorrow_focus, updated_at) VALUES (?,?,?,?,?,?)'
        )
        .bind(
          j.date,
          Number(j.mood ?? 4),
          String(j.wentRight ?? ''),
          String(j.avoidOrFix ?? ''),
          String(j.tomorrowFocus ?? ''),
          j.updatedAt ?? new Date().toISOString()
        )
    );
  }

  // D1 supports batching statements; chunk safely into groups of 50
  for (let i = 0; i < stmts.length; i += 50) {
    await db.batch(stmts.slice(i, i + 50));
  }

  return jsonResponse({ ok: true, restored: stmts.length });
};
