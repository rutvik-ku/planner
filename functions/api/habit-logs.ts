import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !body.habitId || !body.date) return errorResponse('habitId and date required');

  const habitId = String(body.habitId);
  const date = String(body.date);
  const completed = Boolean(body.completed);

  if (completed) {
    await db
      .prepare(
        `INSERT INTO habit_logs (id, habit_id, date, completed)
         VALUES (?, ?, ?, 1)
         ON CONFLICT(habit_id, date) DO UPDATE SET completed = 1`
      )
      .bind(makeId('hl'), habitId, date)
      .run();
  } else {
    await db
      .prepare('DELETE FROM habit_logs WHERE habit_id = ? AND date = ?')
      .bind(habitId, date)
      .run();
  }

  // Auto-sync any goals linked to this habit with the total completed count
  const countRow = await db
    .prepare('SELECT COUNT(*) as total FROM habit_logs WHERE habit_id = ? AND completed = 1')
    .bind(habitId)
    .first<{ total: number }>();
  if (countRow) {
    await db
      .prepare('UPDATE goals SET current_number = ?, updated_at = datetime(\'now\') WHERE linked_habit_id = ?')
      .bind(Number(countRow.total), habitId)
      .run();
  }

  return jsonResponse({ ok: true, completed: fromBool(completed) === 1 });
};
