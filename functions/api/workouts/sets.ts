import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb, todayIso } from '../utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !body.sessionId || !body.exerciseName) {
    return errorResponse('sessionId and exerciseName required');
  }

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('wset');
  await db
    .prepare(
      `INSERT OR REPLACE INTO workout_sets (
        id, session_id, exercise_id, exercise_name, date, set_number,
        weight_kg, reps, completed, is_pr, muscle_groups_json, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      String(body.sessionId),
      body.exerciseId ? String(body.exerciseId) : null,
      String(body.exerciseName),
      String(body.date ?? todayIso()),
      Number(body.setNumber ?? 1),
      Number(body.weightKg ?? 0),
      Number(body.reps ?? 0),
      fromBool(body.completed),
      fromBool(body.isPr),
      JSON.stringify(body.muscleGroups ?? {}),
      body.completedAt ? String(body.completedAt) : null
    )
    .run();

  // Recompute session volume
  const volRow = await db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN completed = 1 THEN MAX(weight_kg, 0) * reps ELSE 0 END), 0) as vol
       FROM workout_sets WHERE session_id = ?`
    )
    .bind(String(body.sessionId))
    .first<{ vol: number }>();

  await db
    .prepare('UPDATE workout_sessions SET total_volume_kg = ? WHERE id = ?')
    .bind(Number(volRow?.vol ?? 0), String(body.sessionId))
    .run();

  return jsonResponse({ ok: true, id });
};
