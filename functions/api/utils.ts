export interface Env {
  DB?: D1Database;
  PASSCODE_SALT?: string;
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ ok: false, error: message }, status);
}

export function requireDb(env: Env): D1Database {
  if (!env.DB) {
    throw new Response(
      JSON.stringify({
        ok: false,
        error: 'Cloudflare D1 binding "DB" is not configured yet. Using local preview mode.',
        mode: 'unconfigured',
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
  return env.DB;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function toBool(val: unknown): boolean {
  return val === true || val === 1 || val === '1';
}

export function fromBool(val: unknown): number {
  return val ? 1 : 0;
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
