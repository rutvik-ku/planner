import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb, todayIso } from '../utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('ws');
  await db
    .prepare(
      `INSERT OR REPLACE INTO workout_sessions (
        id, date, workout_day_id, name, notes, completed, total_volume_kg, started_at, finished_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')), ?)`
    )
    .bind(
      id,
      String(body.date ?? todayIso()),
      body.workoutDayId ? String(body.workoutDayId) : null,
      String(body.name ?? 'Workout'),
      String(body.notes ?? ''),
      fromBool(body.completed),
      Number(body.totalVolumeKg ?? 0),
      body.startedAt ? String(body.startedAt) : null,
      body.finishedAt ? String(body.finishedAt) : null
    )
    .run();

  return jsonResponse({ ok: true, id });
};
