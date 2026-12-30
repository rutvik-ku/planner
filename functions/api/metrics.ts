import { type Env, errorResponse, jsonResponse, makeId, requireDb, todayIso } from './utils';

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const db = requireDb(env);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || !body.action) return errorResponse('action required');

  const date = String(body.date ?? todayIso());
  const action = String(body.action);

  if (action === 'water_add') {
    const amountMl = Number(body.amountMl ?? 0);
    const id = typeof body.id === 'string' && body.id ? body.id : makeId('wl');
    await db.batch([
      db.prepare('INSERT INTO water_logs (id, date, amount_ml) VALUES (?, ?, ?)').bind(id, date, amountMl),
      db
        .prepare(
          `INSERT INTO daily_metrics (date, water_ml, protein_g, updated_at)
           VALUES (?, MAX(0, ?), 0, datetime('now'))
           ON CONFLICT(date) DO UPDATE SET water_ml = MAX(0, water_ml + ?), updated_at = datetime('now')`
        )
        .bind(date, amountMl, amountMl),
    ]);
    return jsonResponse({ ok: true, id });
  }

  if (action === 'water_set') {
    const waterMl = Math.max(0, Number(body.waterMl ?? 0));
    await db
      .prepare(
        `INSERT INTO daily_metrics (date, water_ml, protein_g, updated_at)
         VALUES (?, ?, 0, datetime('now'))
         ON CONFLICT(date) DO UPDATE SET water_ml = ?, updated_at = datetime('now')`
      )
      .bind(date, waterMl, waterMl)
      .run();
    return jsonResponse({ ok: true });
  }

  if (action === 'water_undo') {
    const last = await db
      .prepare('SELECT id, amount_ml FROM water_logs WHERE date = ? ORDER BY created_at DESC LIMIT 1')
      .bind(date)
      .first<{ id: string; amount_ml: number }>();
    if (last) {
      await db.batch([
        db.prepare('DELETE FROM water_logs WHERE id = ?').bind(last.id),
        db
          .prepare(
            `UPDATE daily_metrics SET water_ml = MAX(0, water_ml - ?), updated_at = datetime('now') WHERE date = ?`
          )
          .bind(last.amount_ml, date),
      ]);
    }
    return jsonResponse({ ok: true });
  }

  if (action === 'calories_add') {
    const amountKcal = Number(body.amountKcal ?? 0);
    await db
      .prepare(
        `INSERT INTO daily_metrics (date, water_ml, calories, protein_g, updated_at)
         VALUES (?, 0, MAX(0, ?), 0, datetime('now'))
         ON CONFLICT(date) DO UPDATE SET calories = MAX(0, calories + ?), updated_at = datetime('now')`
      )
      .bind(date, amountKcal, amountKcal)
      .run();
    return jsonResponse({ ok: true });
  }

  if (action === 'calories_set') {
    const calories = Math.max(0, Number(body.calories ?? 0));
    await db
      .prepare(
        `INSERT INTO daily_metrics (date, water_ml, calories, protein_g, updated_at)
         VALUES (?, 0, ?, 0, datetime('now'))
         ON CONFLICT(date) DO UPDATE SET calories = ?, updated_at = datetime('now')`
      )
      .bind(date, calories, calories)
      .run();
    return jsonResponse({ ok: true });
  }

  if (action === 'protein_add') {
    const amountG = Number(body.amountG ?? 0);
    const label = String(body.label ?? 'Quick add');
    const id = typeof body.id === 'string' && body.id ? body.id : makeId('pl');
    await db.batch([
      db
        .prepare('INSERT INTO protein_logs (id, date, amount_g, label) VALUES (?, ?, ?, ?)')
        .bind(id, date, amountG, label),
      db
        .prepare(
          `INSERT INTO daily_metrics (date, water_ml, protein_g, updated_at)
           VALUES (?, 0, MAX(0, ?), datetime('now'))
           ON CONFLICT(date) DO UPDATE SET protein_g = MAX(0, protein_g + ?), updated_at = datetime('now')`
        )
        .bind(date, amountG, amountG),
    ]);
    return jsonResponse({ ok: true, id });
  }

  if (action === 'protein_set') {
    const proteinG = Math.max(0, Number(body.proteinG ?? 0));
    await db
      .prepare(
        `INSERT INTO daily_metrics (date, water_ml, protein_g, updated_at)
         VALUES (?, 0, ?, datetime('now'))
         ON CONFLICT(date) DO UPDATE SET protein_g = ?, updated_at = datetime('now')`
      )
      .bind(date, proteinG, proteinG)
      .run();
    return jsonResponse({ ok: true });
  }

  if (action === 'protein_undo') {
    const last = await db
      .prepare('SELECT id, amount_g FROM protein_logs WHERE date = ? ORDER BY created_at DESC LIMIT 1')
      .bind(date)
      .first<{ id: string; amount_g: number }>();
    if (last) {
      await db.batch([
        db.prepare('DELETE FROM protein_logs WHERE id = ?').bind(last.id),
        db
          .prepare(
            `UPDATE daily_metrics SET protein_g = MAX(0, protein_g - ?), updated_at = datetime('now') WHERE date = ?`
          )
          .bind(last.amount_g, date),
      ]);
    }
    return jsonResponse({ ok: true });
  }

  if (action === 'weight_log') {
    const weightKg = Number(body.weightKg ?? 0);
    const bodyFatPct = body.bodyFatPct === null || body.bodyFatPct === undefined ? null : Number(body.bodyFatPct);
    const notes = String(body.notes ?? '');
    const id = typeof body.id === 'string' && body.id ? body.id : makeId('wt');
    await db.batch([
      db
        .prepare(
          `INSERT INTO weight_logs (id, date, weight_kg, body_fat_pct, notes)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(date) DO UPDATE SET weight_kg = excluded.weight_kg, body_fat_pct = excluded.body_fat_pct, notes = excluded.notes`
        )
        .bind(id, date, weightKg, bodyFatPct, notes),
      db
        .prepare(
          `UPDATE settings SET current_weight_kg = ?, body_fat_pct = COALESCE(?, body_fat_pct), updated_at = datetime('now') WHERE id = 1`
        )
        .bind(weightKg, bodyFatPct),
      db
        .prepare(
          `INSERT INTO daily_metrics (date, water_ml, protein_g, weight_kg, updated_at)
           VALUES (?, 0, 0, ?, datetime('now'))
           ON CONFLICT(date) DO UPDATE SET weight_kg = ?, updated_at = datetime('now')`
        )
        .bind(date, weightKg, weightKg),
    ]);
    return jsonResponse({ ok: true, id });
  }

  if (action === 'notes_set') {
    const notes = String(body.notes ?? '');
    await db
      .prepare(
        `INSERT INTO daily_metrics (date, water_ml, protein_g, notes, updated_at)
         VALUES (?, 0, 0, ?, datetime('now'))
         ON CONFLICT(date) DO UPDATE SET notes = ?, updated_at = datetime('now')`
      )
      .bind(date, notes, notes)
      .run();
    return jsonResponse({ ok: true });
  }

  if (action === 'weight_delete') {
    const id = String(body.id ?? '');
    if (id) await db.prepare('DELETE FROM weight_logs WHERE id = ?').bind(id).run();
    return jsonResponse({ ok: true });
  }

  return errorResponse(`Unknown action: ${action}`);
};
