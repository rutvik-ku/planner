import { type Env, errorResponse, fromBool, jsonResponse, requireDb } from '../utils';

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing task id');

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  await db
    .prepare(
      `UPDATE tasks SET
        title = COALESCE(?, title),
        date = COALESCE(?, date),
        time = CASE WHEN ? = 1 THEN ? ELSE time END,
        duration_min = COALESCE(?, duration_min),
        completed = COALESCE(?, completed),
        completed_at = CASE WHEN ? = 1 THEN ? ELSE completed_at END,
        is_unskippable = COALESCE(?, is_unskippable),
        is_carried_over = COALESCE(?, is_carried_over),
        notes = COALESCE(?, notes),
        updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      body.title ?? null,
      body.date ?? null,
      Object.prototype.hasOwnProperty.call(body, 'time') ? 1 : 0,
      body.time ?? null,
      body.durationMin ?? null,
      typeof body.completed === 'boolean' ? fromBool(body.completed) : null,
      Object.prototype.hasOwnProperty.call(body, 'completedAt') ? 1 : 0,
      body.completedAt ?? null,
      typeof body.isUnskippable === 'boolean' ? fromBool(body.isUnskippable) : null,
      typeof body.isCarriedOver === 'boolean' ? fromBool(body.isCarriedOver) : null,
      body.notes ?? null,
      id
    )
    .run();

  return jsonResponse({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing task id');
  await db.prepare('DELETE FROM tasks WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
};
