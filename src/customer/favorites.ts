import { useSyncExternalStore } from 'react';

const KEY = 'moora_favorit';
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.map(String) : [];
  } catch {
    return [];
  }
}
let ids = read();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Menu kesukaan disimpan di perangkat ini saja, yang terbaru ditandai lebih dulu. */
export const useFavorites = (): string[] =>
  useSyncExternalStore(subscribe, () => ids);

export function toggleFavorite(id: string | number): boolean {
  const key = String(id);
  const added = !ids.includes(key);
  ids = added ? [key, ...ids] : ids.filter((entry) => entry !== key);
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch (error) {
    console.warn('[favorit] tidak tersimpan:', error);
  }
  listeners.forEach((listener) => listener());
  return added;
}
