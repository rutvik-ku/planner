import type { AppDataSnapshot } from '../types';

// Bumped to v2 so old preview caches with mock daily numbers are cleared cleanly
const STORAGE_KEY = 'rutvik_2027_command_center_v2';

export function loadLocalSnapshot(): AppDataSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppDataSnapshot;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.tasks)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalSnapshot(snapshot: AppDataSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function clearLocalSnapshot(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function exportSnapshotJson(snapshot: AppDataSnapshot): void {
  const payload = {
    app: "Rutvik's 2027 Command Center",
    exportedAt: new Date().toISOString(),
    version: 2,
    ...snapshot,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rutvik-2027-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
