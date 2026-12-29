import { type Env, errorResponse, jsonResponse, requireDb, todayIso } from './utils';

export const onRequestPut: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  const date = String(body.date ?? todayIso());
  await db
    .prepare(
      `INSERT INTO journal_entries (date, mood, went_right, avoid_or_fix, tomorrow_focus, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(date) DO UPDATE SET
         mood = excluded.mood,
         went_right = excluded.went_right,
         avoid_or_fix = excluded.avoid_or_fix,
         tomorrow_focus = excluded.tomorrow_focus,
         updated_at = datetime('now')`
    )
    .bind(
      date,
      Math.min(5, Math.max(1, Number(body.mood ?? 4))),
      String(body.wentRight ?? ''),
      String(body.avoidOrFix ?? ''),
      String(body.tomorrowFocus ?? '')
    )
    .run();

  return jsonResponse({ ok: true });
};
