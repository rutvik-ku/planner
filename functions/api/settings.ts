import { type Env, errorResponse, fromBool, jsonResponse, requireDb } from './utils';

export const onRequestPut: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return errorResponse('Invalid JSON payload');

  await db
    .prepare(
      `UPDATE settings SET
        name = COALESCE(?, name),
        current_weight_kg = COALESCE(?, current_weight_kg),
        height_label = COALESCE(?, height_label),
        height_cm = COALESCE(?, height_cm),
        body_fat_pct = COALESCE(?, body_fat_pct),
        fitness_goal = COALESCE(?, fitness_goal),
        unit_system = COALESCE(?, unit_system),
        water_target_ml = COALESCE(?, water_target_ml),
        calorie_goal = COALESCE(?, calorie_goal),
        protein_target_g = COALESCE(?, protein_target_g),
        rollover_unskippables = COALESCE(?, rollover_unskippables),
        aurora_intensity = COALESCE(?, aurora_intensity),
        passcode_hash = CASE WHEN ? = 1 THEN ? ELSE passcode_hash END,
        updated_at = datetime('now')
       WHERE id = 1`
    )
    .bind(
      body.name ?? null,
      body.currentWeightKg ?? null,
      body.heightLabel ?? null,
      body.heightCm ?? null,
      body.bodyFatPct ?? null,
      body.fitnessGoal ?? null,
      body.unitSystem === 'imperial' || body.unitSystem === 'metric' ? body.unitSystem : null,
      body.waterTargetMl ?? null,
      body.calorieGoal ?? null,
      body.proteinTargetG ?? null,
      typeof body.rolloverUnskippables === 'boolean' ? fromBool(body.rolloverUnskippables) : null,
      body.auroraIntensity ?? null,
      Object.prototype.hasOwnProperty.call(body, 'passcodeHash') ? 1 : 0,
      body.passcodeHash ?? null
    )
    .run();

  return jsonResponse({ ok: true });
};
