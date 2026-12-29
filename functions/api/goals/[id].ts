import { type Env, errorResponse, jsonResponse, requireDb } from '../utils';

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!id || !body) return errorResponse('Invalid request');

  await db
    .prepare(
      `UPDATE goals SET
        title = COALESCE(?, title),
        why_text = COALESCE(?, why_text),
        target_number = CASE WHEN ? = 1 THEN ? ELSE target_number END,
        current_number = COALESCE(?, current_number),
        unit_label = COALESCE(?, unit_label),
        linked_habit_id = CASE WHEN ? = 1 THEN ? ELSE linked_habit_id END,
        aim_month = COALESCE(?, aim_month),
        updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      body.title ?? null,
      body.whyText ?? null,
      Object.prototype.hasOwnProperty.call(body, 'targetNumber') ? 1 : 0,
      body.targetNumber ?? null,
      body.currentNumber ?? null,
      body.unitLabel ?? null,
      Object.prototype.hasOwnProperty.call(body, 'linkedHabitId') ? 1 : 0,
      body.linkedHabitId ?? null,
      body.aimMonth ?? null,
      id
    )
    .run();

  return jsonResponse({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing goal id');
  await db.prepare('DELETE FROM goals WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
};
