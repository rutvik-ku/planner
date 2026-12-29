import { type Env, jsonResponse } from './utils';

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  if (!env.DB) {
    return jsonResponse({ ok: false, mode: 'local', message: 'D1 binding DB not found' }, 503);
  }
  try {
    const row = await env.DB.prepare('SELECT 1 as alive').first<{ alive: number }>();
    return jsonResponse({
      ok: Boolean(row?.alive),
      mode: 'd1',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return jsonResponse(
      { ok: false, mode: 'error', error: err instanceof Error ? err.message : 'D1 query failed' },
      500
    );
  }
};
