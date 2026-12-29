import { type Env, errorResponse, jsonResponse, requireDb } from '../../utils';

export const onRequestDelete: PagesFunction<Env> = async ({ env, params }) => {
  const db = requireDb(env);
  const id = String(params.id ?? '');
  if (!id) return errorResponse('Missing exercise id');
  await db.prepare('DELETE FROM workout_exercises WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
};
