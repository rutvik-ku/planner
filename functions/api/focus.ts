import { type Env, errorResponse, jsonResponse, makeId, requireDb, todayIso } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('fs');
  await db
    .prepare(
      `INSERT INTO focus_sessions (id, date, duration_min, task_id, task_title, status, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`
    )
    .bind(
      id,
      String(body.date ?? todayIso()),
      Number(body.durationMin ?? 25),
      body.taskId ? String(body.taskId) : null,
      body.taskTitle ? String(body.taskTitle) : null,
      String(body.status ?? 'completed'),
      body.completedAt ? String(body.completedAt) : null
    )
    .run();

  return jsonResponse({ ok: true, id });
};
