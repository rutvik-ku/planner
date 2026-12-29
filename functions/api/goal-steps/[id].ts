import { type Env, errorResponse, fromBool, jsonResponse, requireDb } from '../utils';

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!id || !body) return errorResponse('Invalid request');

  await db
    .prepare(
      `UPDATE goal_steps SET
        title = COALESCE(?, title),
        completed = COALESCE(?, completed)
       WHERE id = ?`
    )
    .bind(
      body.title ?? null,
      typeof body.completed === 'boolean' ? fromBool(body.completed) : null,
      id
    )
    .run();

  return jsonResponse({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing step id');
  await db.prepare('DELETE FROM goal_steps WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
};
