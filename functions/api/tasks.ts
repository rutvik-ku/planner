import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb, todayIso } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | Record<string, unknown>[] | null;
  if (!body) return errorResponse('Invalid JSON payload');

  const items = Array.isArray(body) ? body : [body];
  const stmts = items.map((t, idx) => {
    const id = typeof t.id === 'string' && t.id ? t.id : makeId('tsk');
    return db
      .prepare(
        `INSERT OR REPLACE INTO tasks (
          id, title, date, time, duration_min, completed, completed_at,
          is_unskippable, is_carried_over, original_date, recurrence_key,
          sort_order, notes, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
      )
      .bind(
        id,
        String(t.title ?? '').trim() || 'Untitled task',
        String(t.date ?? todayIso()),
        t.time ? String(t.time) : null,
        Number(t.durationMin ?? 30),
        fromBool(t.completed),
        t.completedAt ? String(t.completedAt) : null,
        fromBool(t.isUnskippable),
        fromBool(t.isCarriedOver),
        t.originalDate ? String(t.originalDate) : null,
        t.recurrenceKey ? String(t.recurrenceKey) : null,
        Number(t.sortOrder ?? idx),
        String(t.notes ?? '')
      );
  });

  if (stmts.length > 0) await db.batch(stmts);
  return jsonResponse({ ok: true, count: stmts.length });
};
