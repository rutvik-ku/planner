import { type Env, errorResponse, fromBool, jsonResponse, requireDb } from '../utils';

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!id || !body) return errorResponse('Invalid request');

  await db
    .prepare(
      `UPDATE habits SET
        title = COALESCE(?, title),
        category = COALESCE(?, category),
        is_unskippable = COALESCE(?, is_unskippable),
        sort_order = COALESCE(?, sort_order)
       WHERE id = ?`
    )
    .bind(
      body.title ?? null,
      body.category ?? null,
      typeof body.isUnskippable === 'boolean' ? fromBool(body.isUnskippable) : null,
      body.sortOrder ?? null,
      id
    )
    .run();

  return jsonResponse({ ok: true });
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing habit id');
  await db.prepare('DELETE FROM habits WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
};
