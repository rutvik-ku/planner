import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('hab');
  await db
    .prepare(
      `INSERT OR REPLACE INTO habits (id, title, category, is_unskippable, sort_order, active)
       VALUES (?, ?, ?, ?, ?, 1)`
    )
    .bind(
      id,
      String(body.title ?? '').trim() || 'New Habit',
      String(body.category ?? 'discipline'),
      fromBool(body.isUnskippable),
      Number(body.sortOrder ?? 99)
    )
    .run();

  return jsonResponse({ ok: true, id });
};
