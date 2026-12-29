import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !body.goalId) return errorResponse('goalId required');

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('gs');
  await db
    .prepare(
      `INSERT OR REPLACE INTO goal_steps (id, goal_id, title, completed, sort_order)
       VALUES (?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      String(body.goalId),
      String(body.title ?? '').trim() || 'New step',
      fromBool(body.completed),
      Number(body.sortOrder ?? 99)
    )
    .run();

  return jsonResponse({ ok: true, id });
};
