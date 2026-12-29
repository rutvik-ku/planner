import { type Env, errorResponse, fromBool, jsonResponse, makeId, requireDb } from '../utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !body.workoutDayId || !body.name) {
    return errorResponse('workoutDayId and name required');
  }

  const id = typeof body.id === 'string' && body.id ? body.id : makeId('ex');
  await db
    .prepare(
      `INSERT OR REPLACE INTO workout_exercises (
        id, workout_day_id, name, aliases_json, equipment, muscle_groups_json,
        target_sets, target_reps, default_weight_kg, rest_seconds, is_bodyweight, sort_order, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      String(body.workoutDayId),
      String(body.name),
      JSON.stringify(body.aliases ?? []),
      String(body.equipment ?? 'Dumbbells'),
      JSON.stringify(body.muscleGroups ?? { chest: 1 }),
      Number(body.targetSets ?? 3),
      String(body.targetReps ?? '10-12'),
      Number(body.defaultWeightKg ?? 10),
      Number(body.restSeconds ?? 90),
      fromBool(body.isBodyweight),
      Number(body.sortOrder ?? 99),
      String(body.notes ?? '')
    )
    .run();

  return jsonResponse({ ok: true, id });
};
