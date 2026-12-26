"use client";

import { useSyncExternalStore } from "react";

/**
 * Dato que acompaña la visita entre páginas. sessionStorage a propósito: puede incluir
 * nombre y teléfono, y se borra al cerrar la pestaña.
 */
export function createSessionStore<T>(key: string) {
  const listeners = new Set<() => void>();
  let raw: string | null = null;
  let value: T | null = null;

  const read = (): T | null => {
    try {
      const stored = sessionStorage.getItem(key);
      if (stored !== raw) {
        raw = stored;
        value = stored === null ? null : (JSON.parse(stored) as T);
      }
    } catch {
      // Almacenamiento bloqueado o ilegible: se sigue con lo que haya en memoria.
    }
    return value;
  };

  return {
    get: read,
    set(next: T | null) {
      value = next;
      raw = next === null ? null : JSON.stringify(next);
      try {
        if (raw === null) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, raw);
      } catch {}
      listeners.forEach((notify) => notify());
    },
    use: () =>
      useSyncExternalStore(
        (notify) => {
          listeners.add(notify);
          return () => listeners.delete(notify);
        },
        read,
        () => null,
      ),
  };
}
