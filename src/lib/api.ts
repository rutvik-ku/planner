import type { AppDataSnapshot } from '../types';

export interface BootstrapResponse extends AppDataSnapshot {
  ok: boolean;
  mode: 'd1';
}

export async function checkD1Health(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1400);
    const res = await fetch('/api/health', { signal: controller.signal, cache: 'no-store' });
    window.clearTimeout(timer);
    if (!res.ok) return false;
    const data = (await res.json()) as { ok?: boolean; mode?: string };
    return Boolean(data.ok && data.mode === 'd1');
  } catch {
    return false;
  }
}

export async function fetchBootstrap(dateKey: string): Promise<BootstrapResponse | null> {
  try {
    const res = await fetch(`/api/bootstrap?date=${encodeURIComponent(dateKey)}`, {
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as BootstrapResponse;
    return data.ok ? data : null;
  } catch {
    return null;
  }
}

export async function apiRequest(
  path: string,
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  body?: unknown
): Promise<boolean> {
  try {
    const res = await fetch(path, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return res.ok;
  } catch {
    return false;
  }
}
