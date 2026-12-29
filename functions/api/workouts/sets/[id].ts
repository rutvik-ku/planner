import { type Env, errorResponse, fromBool, jsonResponse, requireDb } from '../../utils';

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!id || !body) return errorResponse('Invalid request');

  await db
    .prepare(
      `UPDATE workout_sets SET
        weight_kg = COALESCE(?, weight_kg),
        reps = COALESCE(?, reps),
        completed = COALESCE(?, completed),
        is_pr = COALESCE(?, is_pr),
        completed_at = CASE WHEN ? = 1 THEN ? ELSE completed_at END
       WHERE id = ?`
    )
    .bind(
      body.weightKg ?? null,
      body.reps ?? null,
      typeof body.completed === 'boolean' ? fromBool(body.completed) : null,
      typeof body.isPr === 'boolean' ? fromBool(body.isPr) : null,
      Object.prototype.hasOwnProperty.call(body, 'completedAt') ? 1 : 0,
      body.completedAt ?? null,
      id
    )
    .run();

  const row = await db
    .prepare('SELECT session_id FROM workout_sets WHERE id = ?')
    .bind(id)
    .first<{ session_id: string }>();
  if (row?.session_id) {
    const volRow = await db
      .prepare(
        `SELECT COALESCE(SUM(CASE WHEN completed = 1 THEN MAX(weight_kg, 0) * reps ELSE 0 END), 0) as vol
         FROM workout_sets WHERE session_id = ?`
      )
      .bind(row.session_id)
      .first<{ vol: number }>();
    await db
      .prepare('UPDATE workout_sessions SET total_volume_kg = ? WHERE id = ?')
      .bind(Number(volRow?.vol ?? 0), row.session_id)
      .run();
  }

  return jsonResponse({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing set id');
  await db.prepare('DELETE FROM workout_sets WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
};
