import { type Env, errorResponse, jsonResponse, makeId, requireDb } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('goal');
  await db
    .prepare(
      `INSERT OR REPLACE INTO goals (
        id, title, why_text, target_number, current_number, unit_label,
        linked_habit_id, aim_month, aim_year, sort_order, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
    )
    .bind(
      id,
      String(body.title ?? '').trim() || 'New 2027 Goal',
      String(body.whyText ?? ''),
      body.targetNumber === null || body.targetNumber === undefined ? null : Number(body.targetNumber),
      Number(body.currentNumber ?? 0),
      body.unitLabel ? String(body.unitLabel) : '',
      body.linkedHabitId ? String(body.linkedHabitId) : null,
      Number(body.aimMonth ?? 12),
      Number(body.aimYear ?? 2027),
      Number(body.sortOrder ?? 99)
    )
    .run();

  return jsonResponse({ ok: true, id });
};
