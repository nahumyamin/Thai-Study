import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

// Failure-tolerant wrapper around localStorage. Private browsing or a full quota
// must never break a study activity: a value that can't be written is kept in
// memory, so everything in this tab goes on reading the latest value, and
// useStorageFailing() lets the page say that it won't survive a reload.
const unsaved = new Map(); // key -> latest raw string (null = removed)
const listeners = new Set();
let failing = false;
let failures = 0; // how many separate times saving has stopped working

function setFailing(next) {
  if (failing === next) return;
  failing = next;
  if (next) failures += 1;
  listeners.forEach(l => l());
}

function put(key, raw) {
  if (raw === null) localStorage.removeItem(key);
  else localStorage.setItem(key, raw);
}

// Raw strings, for settings that are not stored as JSON
export function readRaw(key) {
  if (unsaved.has(key)) return unsaved.get(key);
  try { return localStorage.getItem(key); } catch { return null; }
}

export function writeRaw(key, raw) {
  try {
    put(key, raw);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, raw);
  }
  // Space may have been freed, or access restored: try the rest again
  unsaved.forEach((value, k) => {
    if (k === key) return;
    try { put(k, value); unsaved.delete(k); } catch { /* still waiting */ }
  });
  setFailing(unsaved.size > 0);
  window.dispatchEvent(new CustomEvent('thai-study-store', { detail: key }));
  return !unsaved.has(key);
}

export function readStore(key, fallback) {
  const raw = readRaw(key);
  if (raw === null) return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

// Returns false when the value is only being kept for this visit
export function writeStore(key, value) {
  return writeRaw(key, value === null || value === undefined ? null : JSON.stringify(value));
}

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
// 0 while saving works, otherwise a number that is new for each separate failure
export const useStorageFailing = () => useSyncExternalStore(subscribe, () => (failing ? failures : 0));

// useState that persists, and stays in sync between components and tabs.
export function useStored(key, fallback) {
  const [value, setValue] = useState(() => readStore(key, fallback));

  useEffect(() => {
    const sync = (e) => {
      const changed = e.type === 'storage' ? e.key : e.detail;
      if (changed === key) setValue(readStore(key, fallback));
    };
    window.addEventListener('thai-study-store', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('thai-study-store', sync);
      window.removeEventListener('storage', sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const update = useCallback((next) => {
    const resolved = typeof next === 'function' ? next(readStore(key, fallback)) : next;
    writeStore(key, resolved);
    setValue(resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [value, update];
}
